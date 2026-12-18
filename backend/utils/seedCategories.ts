import Category, { type CategoryType } from '../models/Category.model.js';

interface DefaultCategorySeed {
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
}

const DEFAULT_SYSTEM_CATEGORIES: DefaultCategorySeed[] = [
  // Income
  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#16a34a' },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#0d9488' },
  { name: 'Investments', type: 'income', icon: 'trending-up', color: '#2563eb' },
  { name: 'Bonus', type: 'income', icon: 'gift', color: '#7c3aed' },
  { name: 'Other Income', type: 'income', icon: 'plus-circle', color: '#059669' },

  // Expense
  { name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#ea580c' },
  { name: 'Housing & Rent', type: 'expense', icon: 'home', color: '#dc2626' },
  { name: 'Utilities', type: 'expense', icon: 'zap', color: '#ca8a04' },
  { name: 'Transportation', type: 'expense', icon: 'car', color: '#2563eb' },
  { name: 'Healthcare', type: 'expense', icon: 'heart-pulse', color: '#e11d48' },
  { name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#9333ea' },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#db2777' },
  { name: 'Education', type: 'expense', icon: 'book-open', color: '#0284c7' },
  { name: 'Travel', type: 'expense', icon: 'plane', color: '#0891b2' },
  { name: 'Other Expense', type: 'expense', icon: 'receipt', color: '#64748b' },
];

/**
 * Idempotently ensures default platform-wide categories exist.
 */
export async function ensureDefaultCategories(): Promise<void> {
  const ops = DEFAULT_SYSTEM_CATEGORIES.map((cat) => ({
    updateOne: {
      filter: {
        userId: null,
        type: cat.type,
        normalizedName: cat.name.toLowerCase(),
      },
      update: {
        $setOnInsert: {
          ...cat,
          normalizedName: cat.name.toLowerCase(),
          isSystem: true,
          userId: null,
          isActive: true,
        },
      },
      upsert: true,
    },
  }));

  await Category.bulkWrite(ops);
}
