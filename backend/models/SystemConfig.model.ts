import mongoose, { type HydratedDocument, type Model, type Types } from 'mongoose';

export interface ISystemConfig {
  key: string;
  allowRegistrations: boolean;
  maintenanceMode: boolean;
  aiEnabled: boolean;
  defaultBudgetThresholds: number[];
  aiDailyRequestLimit: number;
  aiDailyTokenLimit: number;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ISystemConfigDocument = HydratedDocument<ISystemConfig>;

const systemConfigSchema = new mongoose.Schema<ISystemConfig>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'platform_settings',
    },
    allowRegistrations: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    aiEnabled: {
      type: Boolean,
      default: true,
    },
    defaultBudgetThresholds: {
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
        message: 'defaultBudgetThresholds must contain 1 to 5 values between 1 and 200',
      },
    },
    aiDailyRequestLimit: {
      type: Number,
      default: 60,
      min: 1,
      max: 10_000,
    },
    aiDailyTokenLimit: {
      type: Number,
      default: 100_000,
      min: 1_000,
      max: 10_000_000,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const SystemConfig: Model<ISystemConfig> = mongoose.model<ISystemConfig>(
  'SystemConfig',
  systemConfigSchema
);
export default SystemConfig;
