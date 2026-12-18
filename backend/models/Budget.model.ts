import mongoose, { type Document, type Model, type Types } from 'mongoose';
import { roundMoney } from '../utils/money.js';

export interface IBudget {
  userId: Types.ObjectId;
  categoryId: Types.ObjectId | null;
  month: number;
  year: number;
  limitAmount: number;
  alertThresholds: number[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBudgetDocument extends IBudget, Document {}

const budgetSchema = new mongoose.Schema<IBudgetDocument>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    month: {
      type: Number,
      required: true,
      min: [1, 'Month must be between 1 and 12'],
      max: [12, 'Month must be between 1 and 12'],
    },
    year: {
      type: Number,
      required: true,
      min: [2000, 'Year must be >= 2000'],
      max: [2100, 'Year must be <= 2100'],
    },
    limitAmount: {
      type: Number,
      required: true,
      min: [0.01, 'Budget limit must be greater than 0'],
      set: (v: number) => roundMoney(v),
    },
    alertThresholds: {
      type: [Number],
      default: [80, 100],
      validate: {
        validator(thresholds: number[]) {
          return (
            Array.isArray(thresholds) &&
            thresholds.length > 0 &&
            thresholds.length <= 5 &&
            thresholds.every((t) => Number.isFinite(t) && t >= 1 && t <= 200)
          );
        },
        message: 'alertThresholds must contain 1 to 5 values between 1 and 200',
      },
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

budgetSchema.pre('save', function normalizeThresholds(next) {
  if (this.isModified('alertThresholds')) {
    this.alertThresholds = [...new Set(this.alertThresholds.map((t) => Math.round(t)))].sort(
      (a, b) => a - b
    );
  }
  next();
});

budgetSchema.index(
  { userId: 1, categoryId: 1, month: 1, year: 1 },
  { unique: true }
);
budgetSchema.index({ userId: 1, year: 1, month: 1, isActive: 1 });

const Budget: Model<IBudgetDocument> = mongoose.model<IBudgetDocument>('Budget', budgetSchema);
export default Budget;
