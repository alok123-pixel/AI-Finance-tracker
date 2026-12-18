import type { Request, Response } from 'express';
import type { FilterQuery, Types } from 'mongoose';
import Category, { type ICategoryDocument } from '../models/Category.model.js';
import Transaction from '../models/Transaction.model.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { ensureDefaultCategories } from '../utils/seedCategories.js';
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from '../validators/category.validator.js';

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const { type, includeInactive } = (req.validated?.query ||
    {}) as ListCategoriesQuery;

  const hasSystemCategories = await Category.exists({ isSystem: true });
  if (!hasSystemCategories) {
    await ensureDefaultCategories();
  }

  const filter: FilterQuery<ICategoryDocument> = {
    $or: [{ isSystem: true }, { userId }],
  };

  if (type) {
    filter.type = type;
  }

  if (includeInactive !== 'true') {
    filter.isActive = true;
  }

  const categories = await Category.find(filter)
    .sort({ isSystem: -1, type: 1, name: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: { categories },
  });
});

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { name, type, icon, color } = req.body as CreateCategoryInput;
  const normalizedName = name.trim().toLowerCase();

  // Prevent duplicating an existing platform category name of the same type
  const existingConflict = await Category.findOne({
    type,
    normalizedName,
    $or: [{ isSystem: true }, { userId: user._id }],
  });

  if (existingConflict) {
    throw new AppError(
      `A ${type} category named "${existingConflict.name}" already exists`,
      409
    );
  }

  const category = await Category.create({
    name,
    type,
    icon: icon || 'tag',
    color: color || '#10b981',
    isSystem: false,
    userId: user._id,
    isActive: true,
  });

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: 'CATEGORY_CREATED',
    targetType: 'Category',
    targetId: category._id as Types.ObjectId,
    metadata: { name: category.name, type: category.type },
    ip: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Category created successfully',
    data: { category },
  });
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { id } = req.validated?.params as { id: string };
  const { name, icon, color, isActive } = req.body as UpdateCategoryInput;

  const category = await Category.findOne({
    _id: id,
    $or: [{ userId: user._id }, { isSystem: true }],
  });

  if (!category) {
    throw new AppError('Category not found', 404);
  }

  if (category.isSystem) {
    throw new AppError('Platform default categories cannot be modified', 403);
  }

  if (name !== undefined) {
    const normalizedName = name.trim().toLowerCase();
    const conflict = await Category.findOne({
      _id: { $ne: category._id },
      type: category.type,
      normalizedName,
      $or: [{ isSystem: true }, { userId: user._id }],
    });
    if (conflict) {
      throw new AppError(
        `A ${category.type} category named "${conflict.name}" already exists`,
        409
      );
    }
    category.name = name;
  }

  if (icon !== undefined) category.icon = icon;
  if (color !== undefined) category.color = color;
  if (isActive !== undefined) category.isActive = isActive;

  await category.save();

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: 'CATEGORY_UPDATED',
    targetType: 'Category',
    targetId: category._id as Types.ObjectId,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Category updated successfully',
    data: { category },
  });
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { id } = req.validated?.params as { id: string };

  const category = await Category.findOne({
    _id: id,
    $or: [{ userId: user._id }, { isSystem: true }],
  });

  if (!category) {
    throw new AppError('Category not found', 404);
  }

  if (category.isSystem) {
    throw new AppError('Platform default categories cannot be deleted', 403);
  }

  const inUse = await Transaction.exists({
    userId: user._id,
    categoryId: category._id,
  });

  if (inUse) {
    throw new AppError(
      'Cannot delete category because existing transactions use it. Reassign those transactions first or deactivate the category.',
      409
    );
  }

  await category.deleteOne();

  await recordAuditLog({
    actorId: user._id as Types.ObjectId,
    actorRole: user.role,
    action: 'CATEGORY_DELETED',
    targetType: 'Category',
    targetId: category._id as Types.ObjectId,
    metadata: { name: category.name, type: category.type },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Category deleted successfully',
  });
});
