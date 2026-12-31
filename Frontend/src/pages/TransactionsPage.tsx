import {
  Download,
  FileText,
  Filter,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchCategories } from '../api/categories.api';
import { ApiError } from '../api/client';
import {
  deleteTransaction,
  exportTransactionsBlob,
  fetchTransactions,
  type TransactionFilterParams,
} from '../api/transactions.api';
import { FormAlert } from '../components/common/FormAlert';
import { CsvImportModal } from '../components/transactions/CsvImportModal';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import type {
  Category,
  Pagination,
  Transaction,
  TransactionType,
} from '../types/api.types';
import { invalidateCachePrefix } from '../utils/apiCache';
import { formatCurrency, formatShortDate } from '../utils/formatters';

export function TransactionsPage() {
  const { user } = useAuth();
  const { dashboardRefresh } = useSocket();
  const currency = user?.currency || 'USD';

  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    netBalance: 0,
    filteredCount: 0,
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 15,
    totalItems: 0,
    totalPages: 1,
  });

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [type, setType] = useState<TransactionType | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  const buildActiveFilters = useCallback(
    (includePagination = true): TransactionFilterParams => ({
      ...(type ? { type } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(minAmount !== '' ? { minAmount: Number(minAmount) } : {}),
      ...(maxAmount !== '' ? { maxAmount: Number(maxAmount) } : {}),
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      sortBy,
      sortOrder,
      ...(includePagination ? { page, limit: 15 } : {}),
    }),
    [
      type,
      categoryId,
      startDate,
      endDate,
      minAmount,
      maxAmount,
      debouncedSearch,
      sortBy,
      sortOrder,
      page,
    ]
  );

  const loadData = useCallback(async () => {
    try {
      setErrorMsg('');
      const [catRes, txRes] = await Promise.all([
        fetchCategories({ includeInactive: true }),
        fetchTransactions(buildActiveFilters(true)),
      ]);
      setCategories(catRes.data.categories);
      setTransactions(txRes.data.transactions);
      setSummary(txRes.data.summary);
      setPagination(txRes.data.pagination);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to load transactions.'
      );
    } finally {
      setLoading(false);
    }
  }, [buildActiveFilters]);

  useEffect(() => {
    void loadData();
  }, [loadData, dashboardRefresh.count]);

  const handleResetFilters = () => {
    setSearch('');
    setType('');
    setCategoryId('');
    setStartDate('');
    setEndDate('');
    setMinAmount('');
    setMaxAmount('');
    setSortBy('date');
    setSortOrder('desc');
    setPage(1);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this transaction permanently?')) return;
    try {
      await deleteTransaction(id);
      invalidateCachePrefix('dashboard:');
      invalidateCachePrefix('analytics:');
      void loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to delete transaction.'
      );
    }
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    setExporting(format);
    setErrorMsg('');
    try {
      const blob = await exportTransactionsBlob(format, buildActiveFilters(false));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transactions-${new Date().toISOString().slice(0, 10)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : `Failed to export ${format.toUpperCase()}.`
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Transaction{' '}
            <span className="font-serif-italic text-emerald-950">Ledger</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Filter, import, export, and manage your income and expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60"
          >
            {exporting === 'csv' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            CSV
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            PDF
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Transaction
          </button>
        </div>
      </div>

      {errorMsg && <FormAlert type="error" message={errorMsg} />}

      {/* Summary Strip */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="fintara-card fintara-card-glow fintara-fade-slide p-4">
          <span className="text-xs font-medium text-zinc-500">Filtered Income</span>
          <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
            +{formatCurrency(summary.totalIncome, currency)}
          </p>
        </div>
        <div className="fintara-card fintara-card-glow fintara-fade-slide p-4">
          <span className="text-xs font-medium text-zinc-500">Filtered Expense</span>
          <p className="mt-1 text-xl font-bold text-zinc-900 tabular-nums">
            -{formatCurrency(summary.totalExpense, currency)}
          </p>
        </div>
        <div className="fintara-card fintara-card-glow fintara-fade-slide p-4">
          <span className="text-xs font-medium text-zinc-500">
            Filtered Net ({summary.filteredCount} items)
          </span>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              summary.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {formatCurrency(summary.netBalance, currency)}
          </p>
        </div>
      </section>

      {/* Filter Card */}
      <section className="fintara-card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            <Filter className="h-3.5 w-3.5" />
            Filters &amp; Sorting
          </span>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-zinc-900"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search description or notes..."
              className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as TransactionType | '');
              setPage(1);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
          >
            <option value="">All Types</option>
            <option value="expense">Expenses only</option>
            <option value="income">Income only</option>
          </select>

          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name} ({cat.type})
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'amount')}
              className="rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-emerald-500"
            >
              <option value="date">Sort: Date</option>
              <option value="amount">Sort: Amount</option>
            </select>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc')}
              className="rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-emerald-500"
            >
              <option value="desc">Newest / High</option>
              <option value="asc">Oldest / Low</option>
            </select>
          </div>

          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
          />

          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
          />

          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Min amount"
            value={minAmount}
            onChange={(e) => {
              setMinAmount(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
          />

          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Max amount"
            value={maxAmount}
            onChange={(e) => {
              setMaxAmount(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500"
          />
        </div>
      </section>

      {/* Transactions Table */}
      <section className="fintara-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-zinc-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
            Loading transactions...
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500">
            No transactions match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-100 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Method / Source</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {transactions.map((tx) => {
                  const cat =
                    typeof tx.categoryId === 'object' ? tx.categoryId : null;
                  const isIncome = tx.type === 'income';
                  return (
                    <tr key={tx._id} className="fintara-row-spotlight">
                      <td className="whitespace-nowrap px-4 py-3 text-zinc-600">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-zinc-900">
                          {tx.description || cat?.name || tx.type}
                        </p>
                        {tx.notes && (
                          <p className="mt-0.5 text-[11px] text-zinc-500">
                            {tx.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: cat?.color || '#10b981' }}
                          />
                          {cat?.name || 'Uncategorized'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-zinc-500">
                        <span className="capitalize">
                          {tx.paymentMethod.replace('_', ' ')}
                        </span>
                        {tx.source !== 'manual' && (
                          <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            {tx.source === 'recurring' ? 'Recurring' : 'CSV'}
                          </span>
                        )}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums ${
                          isIncome ? 'text-emerald-600' : 'text-zinc-900'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label="Edit transaction"
                          onClick={() => {
                            setEditingTx(tx);
                            setTxModalOpen(true);
                          }}
                          className="mr-1 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete transaction"
                          onClick={() => handleDelete(tx._id)}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-xs text-zinc-600">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems}{' '}
              total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-full border border-zinc-200 px-3 py-1 font-semibold hover:bg-zinc-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-full border border-zinc-200 px-3 py-1 font-semibold hover:bg-zinc-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <TransactionModal
        open={txModalOpen}
        categories={categories}
        editing={editingTx}
        onClose={() => setTxModalOpen(false)}
        onSaved={() => {
          invalidateCachePrefix('dashboard:');
          invalidateCachePrefix('analytics:');
          void loadData();
        }}
      />

      <CsvImportModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        onImported={() => {
          invalidateCachePrefix('dashboard:');
          invalidateCachePrefix('analytics:');
          void loadData();
        }}
      />
    </div>
  );
}
