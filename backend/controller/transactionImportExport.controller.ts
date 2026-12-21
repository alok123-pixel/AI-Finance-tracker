import { parse } from 'csv-parse/sync';
import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import Category from '../models/Category.model.js';
import Transaction, {
  PAYMENT_METHODS,
  TRANSACTION_TYPES,
  type PaymentMethod,
  type TransactionType,
} from '../models/Transaction.model.js';
import { evaluateBudgetsForTransactions } from '../services/budget.service.js';
import { emitDashboardRefresh } from '../sockets/socket.emitter.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { roundMoney } from '../utils/money.js';
import {
  buildTransactionQuery,
  computeTransactionSummary,
} from '../utils/transactionQuery.js';
import type { ListTransactionsQuery } from '../validators/transaction.validator.js';

const MAX_IMPORT_ROWS = 2000;
const MAX_PDF_ROWS = 1000;

const csvRowSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amount: z.coerce.number().finite().positive().max(1_000_000_000),
  category: z.string().trim().min(1, 'Category is required'),
  date: z.coerce.date({ invalid_type_error: 'Invalid date' }),
  description: z.string().trim().max(240).optional().default(''),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default('other'),
  notes: z.string().trim().max(500).optional().default(''),
});

function escapeCsvCell(rawValue: unknown): string {
  let str = String(rawValue ?? '');
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatIsoDate(date: Date | string): string {
  return new Date(date).toISOString().slice(0, 10);
}

function formatMoneyDisplay(amount: number, currency: string): string {
  return `${currency} ${roundMoney(amount).toFixed(2)}`;
}

export const importTransactionsCsv = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const userId = user._id as Types.ObjectId;

    if (!req.file || !req.file.buffer) {
      throw new AppError('CSV file is required under field name "file"', 400);
    }

    const csvText = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '');
    if (!csvText.trim()) {
      throw new AppError('Uploaded CSV file is empty', 400);
    }

    let rawRows: Record<string, string>[];
    try {
      rawRows = parse(csvText, {
        columns: (headers: string[]) => headers.map((h) => h.trim().toLowerCase()),
        skip_empty_lines: true,
        trim: true,
      }) as Record<string, string>[];
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Malformed CSV format';
      throw new AppError(`Could not parse CSV: ${msg}`, 400);
    }

    if (rawRows.length === 0) {
      throw new AppError('CSV file contains no data rows', 400);
    }

    if (rawRows.length > MAX_IMPORT_ROWS) {
      throw new AppError(
        `CSV import is limited to ${MAX_IMPORT_ROWS} rows per upload`,
        400
      );
    }

    const accessibleCategories = await Category.find({
      isActive: true,
      $or: [{ isSystem: true }, { userId }],
    })
      .select('_id type normalizedName isSystem')
      .lean();

    const categoryMap = new Map<string, Types.ObjectId>();
    // Prefer user custom category if a name somehow overlaps, otherwise system
    for (const cat of accessibleCategories) {
      const key = `${cat.type}:${cat.normalizedName}`;
      if (!cat.isSystem || !categoryMap.has(key)) {
        categoryMap.set(key, cat._id as Types.ObjectId);
      }
    }

    const validDocs: Array<{
      userId: Types.ObjectId;
      type: TransactionType;
      amount: number;
      categoryId: Types.ObjectId;
      description: string;
      date: Date;
      paymentMethod: PaymentMethod;
      notes: string;
      source: 'csv_import';
    }> = [];

    const rowErrors: Array<{ row: number; message: string }> = [];

    rawRows.forEach((raw, index) => {
      const rowNumber = index + 2; // 1-based header + data offset
      const normalizedInput = {
        type: (raw.type || '').toLowerCase(),
        amount: raw.amount,
        category: raw.category || raw.categoryname || '',
        date: raw.date,
        description: raw.description || '',
        paymentMethod: (
          raw.paymentmethod ||
          raw.payment_method ||
          'other'
        ).toLowerCase(),
        notes: raw.notes || '',
      };

      const parsed = csvRowSchema.safeParse(normalizedInput);
      if (!parsed.success) {
        const msg = parsed.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ');
        rowErrors.push({ row: rowNumber, message: msg });
        return;
      }

      const data = parsed.data;
      const catKey = `${data.type}:${data.category.toLowerCase()}`;
      const matchedCategoryId = categoryMap.get(catKey);
      if (!matchedCategoryId) {
        rowErrors.push({
          row: rowNumber,
          message: `No active ${data.type} category found matching "${data.category}"`,
        });
        return;
      }

      validDocs.push({
        userId,
        type: data.type,
        amount: roundMoney(data.amount),
        categoryId: matchedCategoryId,
        description: data.description,
        date: data.date,
        paymentMethod: data.paymentMethod,
        notes: data.notes,
        source: 'csv_import',
      });
    });

    let importedCount = 0;
    let triggeredAlerts: Awaited<ReturnType<typeof evaluateBudgetsForTransactions>> = [];
    if (validDocs.length > 0) {
      const inserted = await Transaction.insertMany(validDocs);
      importedCount = inserted.length;

      triggeredAlerts = await evaluateBudgetsForTransactions(
        userId,
        inserted.map((tx) => ({
          date: tx.date,
          categoryId: tx.categoryId,
          type: tx.type,
        }))
      );

      await recordAuditLog({
        actorId: userId,
        actorRole: user.role,
        action: 'TRANSACTIONS_CSV_IMPORTED',
        targetType: 'Transaction',
        metadata: {
          totalRows: rawRows.length,
          importedCount,
          skippedCount: rowErrors.length,
        },
        ip: req.ip,
      });

      emitDashboardRefresh(String(userId), 'csv_imported', { importedCount });
    }

    res.status(importedCount > 0 ? 201 : 200).json({
      success: true,
      message: `Processed ${rawRows.length} CSV rows: ${importedCount} imported, ${rowErrors.length} skipped.`,
      data: {
        totalRows: rawRows.length,
        importedCount,
        skippedCount: rowErrors.length,
        errors: rowErrors,
        triggeredAlerts,
      },
    });
  }
);

export const exportTransactionsCsv = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const userId = user._id as Types.ObjectId;
    const query = req.validated?.query as ListTransactionsQuery;
    const { filter, sortOptions } = buildTransactionQuery(userId, query);

    const transactions = await Transaction.find(filter)
      .sort(sortOptions)
      .populate<{ categoryId: { name?: string } | null }>('categoryId', 'name')
      .lean();

    const headers = [
      'Date',
      'Type',
      'Category',
      'Amount',
      'PaymentMethod',
      'Description',
      'Notes',
      'Source',
    ];

    const lines = [
      headers.join(','),
      ...transactions.map((tx) => {
        const categoryName =
          tx.categoryId && typeof tx.categoryId === 'object'
            ? tx.categoryId.name || 'Uncategorized'
            : 'Uncategorized';
        return [
          escapeCsvCell(formatIsoDate(tx.date)),
          escapeCsvCell(tx.type),
          escapeCsvCell(categoryName),
          escapeCsvCell(roundMoney(tx.amount).toFixed(2)),
          escapeCsvCell(tx.paymentMethod),
          escapeCsvCell(tx.description),
          escapeCsvCell(tx.notes),
          escapeCsvCell(tx.source),
        ].join(',');
      }),
    ];

    const filename = `transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(lines.join('\r\n'));
  }
);

function renderPdfStatementBuffer(params: {
  userName: string;
  userEmail: string;
  currency: string;
  filterLabel: string;
  summary: { totalIncome: number; totalExpense: number; netBalance: number };
  totalMatching: number;
  rows: Array<{
    date: Date;
    type: string;
    categoryName: string;
    description: string;
    paymentMethod: string;
    amount: number;
  }>;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    const { userName, userEmail, currency, filterLabel, summary, totalMatching, rows } =
      params;

    // Header Banner
    doc.rect(40, 40, 515, 58).fill('#022c22');
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('AI-Powered Personal Finance Manager', 56, 52);
    doc
      .fillColor('#a7f3d0')
      .font('Helvetica')
      .fontSize(9.5)
      .text(`Transaction Statement  |  ${userName} (${userEmail})`, 56, 74);

    // Metadata line
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9)
      .text(`Generated: ${new Date().toISOString().slice(0, 10)}   |   Filter: ${filterLabel}`, 40, 110);

    // Summary Cards
    const cardY = 130;
    const cardW = 165;
    const cards = [
      {
        label: 'TOTAL INCOME',
        value: formatMoneyDisplay(summary.totalIncome, currency),
        bg: '#ecfdf5',
        color: '#065f46',
      },
      {
        label: 'TOTAL EXPENSE',
        value: formatMoneyDisplay(summary.totalExpense, currency),
        bg: '#fff1f2',
        color: '#9f1239',
      },
      {
        label: 'NET BALANCE',
        value: formatMoneyDisplay(summary.netBalance, currency),
        bg: '#f8fafc',
        color: '#0f172a',
      },
    ];

    cards.forEach((card, idx) => {
      const x = 40 + idx * (cardW + 10);
      doc.roundedRect(x, cardY, cardW, 48, 5).fillAndStroke(card.bg, '#e2e8f0');
      doc
        .fillColor('#64748b')
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(card.label, x + 10, cardY + 9, { width: cardW - 20 });
      doc
        .fillColor(card.color)
        .font('Helvetica-Bold')
        .fontSize(12)
        .text(card.value, x + 10, cardY + 23, { width: cardW - 20 });
    });

    const drawTableHeader = (y: number): number => {
      doc.rect(40, y, 515, 22).fill('#0f172a');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8.5);
      doc.text('Date', 46, y + 7, { width: 64 });
      doc.text('Type', 112, y + 7, { width: 52 });
      doc.text('Category', 166, y + 7, { width: 110 });
      doc.text('Description', 278, y + 7, { width: 185 });
      doc.text('Amount', 465, y + 7, { width: 84, align: 'right' });
      return y + 22;
    };

    let y = drawTableHeader(194);
    const pageBottom = 775;

    if (rows.length === 0) {
      doc
        .fillColor('#64748b')
        .font('Helvetica')
        .fontSize(10)
        .text('No transactions match the selected filters.', 40, y + 16);
    } else {
      rows.forEach((row, idx) => {
        if (y + 20 > pageBottom) {
          doc.addPage();
          y = drawTableHeader(40);
        }

        if (idx % 2 === 1) {
          doc.rect(40, y, 515, 20).fill('#f8fafc');
        }

        const isIncome = row.type === 'income';
        doc.font('Helvetica').fontSize(8.5).fillColor('#1e293b');
        doc.text(formatIsoDate(row.date), 46, y + 6, { width: 64, lineBreak: false });
        doc
          .fillColor(isIncome ? '#059669' : '#dc2626')
          .text(row.type, 112, y + 6, { width: 52, lineBreak: false });
        doc
          .fillColor('#1e293b')
          .text(row.categoryName.slice(0, 22), 166, y + 6, {
            width: 110,
            lineBreak: false,
          });
        doc.text((row.description || '-').slice(0, 38), 278, y + 6, {
          width: 185,
          lineBreak: false,
        });
        doc
          .font('Helvetica-Bold')
          .fillColor(isIncome ? '#059669' : '#dc2626')
          .text(
            `${isIncome ? '+' : '-'}${roundMoney(row.amount).toFixed(2)}`,
            465,
            y + 6,
            { width: 84, align: 'right', lineBreak: false }
          );

        y += 20;
      });
    }

    if (totalMatching > rows.length) {
      if (y + 24 > pageBottom) doc.addPage();
      doc
        .fillColor('#64748b')
        .font('Helvetica-Oblique')
        .fontSize(8.5)
        .text(
          `Showing latest ${rows.length} of ${totalMatching} matching transactions. Use CSV export for the complete dataset.`,
          40,
          y + 10
        );
    }

    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i += 1) {
      doc.switchToPage(i);
      doc
        .fillColor('#94a3b8')
        .font('Helvetica')
        .fontSize(8)
        .text(
          `Page ${i + 1} of ${range.count}  •  Authoritative backend statement`,
          40,
          805,
          { width: 515, align: 'center' }
        );
    }

    doc.end();
  });
}

export const exportTransactionsPdf = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const userId = user._id as Types.ObjectId;
    const query = req.validated?.query as ListTransactionsQuery;
    const { filter, sortOptions } = buildTransactionQuery(userId, query);

    const [transactions, totalMatching, summary] = await Promise.all([
      Transaction.find(filter)
        .sort(sortOptions)
        .limit(MAX_PDF_ROWS)
        .populate<{ categoryId: { name?: string } | null }>('categoryId', 'name')
        .lean(),
      Transaction.countDocuments(filter),
      computeTransactionSummary(filter),
    ]);

    const filterParts: string[] = [];
    if (query.type) filterParts.push(`type=${query.type}`);
    if (query.startDate) filterParts.push(`from=${query.startDate}`);
    if (query.endDate) filterParts.push(`to=${query.endDate}`);
    if (query.search) filterParts.push(`search="${query.search}"`);
    const filterLabel = filterParts.length > 0 ? filterParts.join(', ') : 'All transactions';

    const rows = transactions.map((tx) => ({
      date: tx.date,
      type: tx.type,
      categoryName:
        tx.categoryId && typeof tx.categoryId === 'object'
          ? tx.categoryId.name || 'Uncategorized'
          : 'Uncategorized',
      description: tx.description,
      paymentMethod: tx.paymentMethod,
      amount: tx.amount,
    }));

    const pdfBuffer = await renderPdfStatementBuffer({
      userName: user.name,
      userEmail: user.email,
      currency: user.currency || 'USD',
      filterLabel,
      summary,
      totalMatching,
      rows,
    });

    const filename = `transactions-${new Date().toISOString().slice(0, 10)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(pdfBuffer);
  }
);
