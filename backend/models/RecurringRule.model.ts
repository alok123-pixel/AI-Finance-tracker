import mongoose, { type Document, type Model, type Types } from 'mongoose';
import {
  PAYMENT_METHODS,
  TRANSACTION_TYPES,
  type PaymentMethod,
  type TransactionType,
} from './Transaction.model.js';
import { roundMoney } from '../utils/money.js';

export const RECURRING_FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
export type RecurringFrequency = (typeof RECURRING_FREQUENCIES)[number];

export interface IRecurringRule {
  userId: Types.ObjectId;
  type: TransactionType;
  amount: number;
  categoryId: Types.ObjectId;
  description: string;
  paymentMethod: PaymentMethod;
  notes: string;
  frequency: RecurringFrequency;
  startDate: Date;
  endDate: Date | null;
  nextRunDate: Date;
  lastRunDate: Date | null;
  lastRunPeriodKey: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IRecurringRuleDocument extends IRecurringRule, Document {}

const recurringRuleSchema = new mongoose.Schema<IRecurringRuleDocument>(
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
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Amount must be greater than 0'],
      set: (v: number) => roundMoney(v),
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'other',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    frequency: {
      type: String,
      enum: RECURRING_FREQUENCIES,
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      default: null,
    },
    nextRunDate: {
      type: Date,
      required: true,
    },
    lastRunDate: {
      type: Date,
      default: null,
    },
    lastRunPeriodKey: {
      type: String,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

recurringRuleSchema.index({ isActive: 1, nextRunDate: 1 });
recurringRuleSchema.index({ userId: 1, isActive: 1, nextRunDate: 1 });

const RecurringRule: Model<IRecurringRuleDocument> =
  mongoose.model<IRecurringRuleDocument>('RecurringRule', recurringRuleSchema);
export default RecurringRule;
