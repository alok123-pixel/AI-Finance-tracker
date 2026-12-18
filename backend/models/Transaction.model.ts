import mongoose, { type Document, type Model, type Types } from 'mongoose';
import { roundMoney } from '../utils/money.js';

export const TRANSACTION_TYPES = ['income', 'expense'] as const;
export const TRANSACTION_SOURCES = ['manual', 'recurring', 'csv_import'] as const;
export const PAYMENT_METHODS = [
  'cash',
  'card',
  'bank_transfer',
  'upi',
  'wallet',
  'other',
] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface ITransaction {
  userId: Types.ObjectId;
  type: TransactionType;
  amount: number;
  categoryId: Types.ObjectId;
  description: string;
  date: Date;
  paymentMethod: PaymentMethod;
  notes: string;
  source: TransactionSource;
  recurringRuleId: Types.ObjectId | null;
  recurringPeriodKey: string | null;
  aiSuggestedCategoryId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITransactionDocument extends ITransaction, Document {}

const transactionSchema = new mongoose.Schema<ITransactionDocument>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: TRANSACTION_TYPES,
      required: [true, 'Transaction type is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
      set: (v: number) => roundMoney(v),
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [240, 'Description cannot exceed 240 characters'],
      default: '',
    },
    date: {
      type: Date,
      required: [true, 'Transaction date is required'],
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'other',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    source: {
      type: String,
      enum: TRANSACTION_SOURCES,
      default: 'manual',
    },
    recurringRuleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecurringRule',
      default: null,
    },
    recurringPeriodKey: {
      type: String,
      default: null,
    },
    aiSuggestedCategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ userId: 1, date: -1, createdAt: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });
transactionSchema.index({ userId: 1, categoryId: 1, date: -1 });
transactionSchema.index({ userId: 1, amount: 1 });
transactionSchema.index(
  { recurringRuleId: 1, recurringPeriodKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      recurringRuleId: { $type: 'objectId' },
      recurringPeriodKey: { $type: 'string' },
    },
  }
);

const Transaction: Model<ITransactionDocument> = mongoose.model<ITransactionDocument>(
  'Transaction',
  transactionSchema
);
export default Transaction;
