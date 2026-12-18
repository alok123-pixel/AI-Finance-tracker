import mongoose, { type Document, type Model, type Types } from 'mongoose';

export const CATEGORY_TYPES = ['income', 'expense'] as const;
export type CategoryType = (typeof CATEGORY_TYPES)[number];

export interface ICategory {
  name: string;
  normalizedName: string;
  type: CategoryType;
  icon: string;
  color: string;
  isSystem: boolean;
  userId: Types.ObjectId | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICategoryDocument extends ICategory, Document {}

const categorySchema = new mongoose.Schema<ICategoryDocument>(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters'],
      maxlength: [50, 'Category name cannot exceed 50 characters'],
    },
    normalizedName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: CATEGORY_TYPES,
      required: [true, 'Category type is required'],
    },
    icon: {
      type: String,
      trim: true,
      maxlength: 40,
      default: 'tag',
    },
    color: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '#10b981',
    },
    isSystem: {
      type: Boolean,
      default: false,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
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

categorySchema.pre('validate', function syncNormalizedName(next) {
  if (this.name) {
    this.normalizedName = this.name.trim().toLowerCase();
  }
  next();
});

categorySchema.index(
  { userId: 1, type: 1, normalizedName: 1 },
  { unique: true }
);
categorySchema.index({ isSystem: 1, isActive: 1, type: 1 });

const Category: Model<ICategoryDocument> = mongoose.model<ICategoryDocument>(
  'Category',
  categorySchema
);
export default Category;
