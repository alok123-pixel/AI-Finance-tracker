export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'deactivated' | 'restricted';
export type TransactionType = 'income' | 'expense';
export type PaymentMethod =
  | 'cash'
  | 'card'
  | 'bank_transfer'
  | 'upi'
  | 'wallet'
  | 'other';
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface NotificationPrefs {
  emailBudgetAlerts: boolean;
  emailMonthlySummary: boolean;
  realtimeAlerts: boolean;
}

export interface User {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  isEmailVerified: boolean;
  currency: string;
  phone?: string;
  avatarUrl?: string;
  notificationPrefs: NotificationPrefs;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface Pagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface Category {
  _id: string;
  name: string;
  normalizedName: string;
  type: TransactionType;
  icon: string;
  color: string;
  isSystem: boolean;
  userId: string | null;
  isActive: boolean;
}

export interface Transaction {
  _id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  categoryId: Pick<Category, '_id' | 'name' | 'type' | 'icon' | 'color' | 'isSystem'> | string;
  description: string;
  date: string;
  paymentMethod: PaymentMethod;
  notes: string;
  source: 'manual' | 'recurring' | 'csv_import';
  createdAt: string;
}

export interface RecurringRule {
  _id: string;
  type: TransactionType;
  amount: number;
  categoryId: Pick<Category, '_id' | 'name' | 'type' | 'icon' | 'color' | 'isSystem'> | string;
  description: string;
  paymentMethod: PaymentMethod;
  notes: string;
  frequency: RecurringFrequency;
  startDate: string;
  endDate: string | null;
  nextRunDate: string;
  lastRunDate: string | null;
  isActive: boolean;
}

export interface Budget {
  _id: string;
  userId: string;
  categoryId: Pick<Category, '_id' | 'name' | 'type' | 'icon' | 'color' | 'isSystem'> | null;
  month: number;
  year: number;
  limitAmount: number;
  alertThresholds: number[];
  isActive: boolean;
  spentAmount: number;
  remainingAmount: number;
  percentageUsed: number;
  status: 'on_track' | 'warning' | 'exceeded';
  triggeredThresholds: number[];
}

export interface TriggeredBudgetAlert {
  budgetId: string;
  categoryId: string | null;
  budgetLabel: string;
  month: number;
  year: number;
  threshold: number;
  spentAmount: number;
  limitAmount: number;
  percentageUsed: number;
  notifiedViaEmail: boolean;
}

export interface BudgetAlertLogItem {
  _id: string;
  budgetId: string;
  categoryId: Pick<Category, '_id' | 'name' | 'icon' | 'color'> | null;
  month: number;
  year: number;
  threshold: number;
  spentAmount: number;
  limitAmount: number;
  percentageUsed: number;
  notifiedViaEmail: boolean;
  notifiedViaSocket: boolean;
  createdAt: string;
}

export interface PeriodTotals {
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
  transactionCount: number;
}

export interface CategoryDistributionItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  count: number;
  percentage: number;
}

export interface MonthlyTrendItem {
  year: number;
  month: number;
  label: string;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  transactionCount: number;
  momIncomeChangePct: number | null;
  momExpenseChangePct: number | null;
  momNetSavingsChange: number | null;
}

export interface AnalyticsOverview {
  period: { month: number; year: number; label: string };
  monthlySummary: PeriodTotals;
  yearlySummary: PeriodTotals;
  topExpenseCategories: CategoryDistributionItem[];
  budgets: Budget[];
}

export interface AIConversationSummary {
  _id: string;
  title: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface AIConversationDetail extends AIConversationSummary {
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    promptVersion?: string;
    createdAt: string;
  }>;
}

export interface AdminActivityEvent {
  eventId: string;
  activityType: 'connection' | 'transaction_activity' | 'budget_alert';
  activeUsersCount: number;
  activeSocketsCount: number;
  timestamp: string;
}

export interface PlatformAnnouncementEvent {
  eventId: string;
  title: string;
  message: string;
  targetRole?: 'all' | 'user' | 'admin';
  timestamp: string;
}

export interface AnnouncementItem {
  _id: string;
  title: string;
  message: string;
  targetRole: 'all' | 'user' | 'admin';
  createdAt: string;
}
