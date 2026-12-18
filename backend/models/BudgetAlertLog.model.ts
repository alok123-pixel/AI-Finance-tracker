import mongoose, { type Document, type Model, type Types } from 'mongoose';

export interface IBudgetAlertLog {
  userId: Types.ObjectId;
  budgetId: Types.ObjectId;
  categoryId: Types.ObjectId | null;
  month: number;
  year: number;
  threshold: number;
  spentAmount: number;
  limitAmount: number;
  percentageUsed: number;
  notifiedViaEmail: boolean;
  notifiedViaSocket: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBudgetAlertLogDocument extends IBudgetAlertLog, Document {}

const budgetAlertLogSchema = new mongoose.Schema<IBudgetAlertLogDocument>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    budgetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Budget',
      required: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    threshold: {
      type: Number,
      required: true,
    },
    spentAmount: {
      type: Number,
      required: true,
    },
    limitAmount: {
      type: Number,
      required: true,
    },
    percentageUsed: {
      type: Number,
      required: true,
    },
    notifiedViaEmail: {
      type: Boolean,
      default: false,
    },
    notifiedViaSocket: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

budgetAlertLogSchema.index(
  { userId: 1, budgetId: 1, month: 1, year: 1, threshold: 1 },
  { unique: true }
);
budgetAlertLogSchema.index({ userId: 1, createdAt: -1 });

const BudgetAlertLog: Model<IBudgetAlertLogDocument> =
  mongoose.model<IBudgetAlertLogDocument>('BudgetAlertLog', budgetAlertLogSchema);
export default BudgetAlertLog;
