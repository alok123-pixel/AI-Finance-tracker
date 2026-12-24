import mongoose, { type Document, type Model } from 'mongoose';

export const USER_ROLES = ['user', 'admin'] as const;
export const USER_STATUSES = ['active', 'deactivated', 'restricted'] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];

export interface INotificationPrefs {
  emailBudgetAlerts: boolean;
  emailMonthlySummary: boolean;
  realtimeAlerts: boolean;
}

export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  isEmailVerified: boolean;
  emailVerificationTokenHash?: string;
  emailVerificationOtpHash?: string;
  emailVerificationExpiresAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  currency: string;
  phone?: string;
  avatarUrl?: string;
  notificationPrefs: INotificationPrefs;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserDocument extends IUser, Document {}

const userSchema = new mongoose.Schema<IUserDocument>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'user',
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: 'active',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
    },
    emailVerificationOtpHash: {
      type: String,
      select: false,
    },
    emailVerificationExpiresAt: {
      type: Date,
      select: false,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'USD',
      minlength: 3,
      maxlength: 3,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 25,
    },
    avatarUrl: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    notificationPrefs: {
      emailBudgetAlerts: { type: Boolean, default: true },
      emailMonthlySummary: { type: Boolean, default: true },
      realtimeAlerts: { type: Boolean, default: true },
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ createdAt: -1 });

const User: Model<IUserDocument> = mongoose.model<IUserDocument>('User', userSchema);
export default User;
