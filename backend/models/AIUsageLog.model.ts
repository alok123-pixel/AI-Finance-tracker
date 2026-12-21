import mongoose, { type HydratedDocument, type Model, type Types } from 'mongoose';

export const AI_FEATURES = [
  'categorize',
  'monthly_summary',
  'chat_qa',
  'budget_suggest',
  'anomaly_detect',
  'spending_insights',
] as const;

export const AI_USAGE_STATUSES = ['success', 'failed', 'invalid_output'] as const;

export type AIFeature = (typeof AI_FEATURES)[number];
export type AIUsageStatus = (typeof AI_USAGE_STATUSES)[number];

export interface IAIUsageLog {
  userId: Types.ObjectId;
  feature: AIFeature;
  promptVersion: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  status: AIUsageStatus;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type IAIUsageLogDocument = HydratedDocument<IAIUsageLog>;

const aiUsageLogSchema = new mongoose.Schema<IAIUsageLog>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    feature: {
      type: String,
      enum: AI_FEATURES,
      required: true,
    },
    promptVersion: {
      type: String,
      required: true,
      maxlength: 20,
    },
    model: {
      type: String,
      required: true,
      maxlength: 100,
    },
    promptTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    completionTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: AI_USAGE_STATUSES,
      required: true,
    },
    errorMessage: {
      type: String,
      maxlength: 480,
    },
  },
  {
    timestamps: true,
  }
);

aiUsageLogSchema.index({ userId: 1, createdAt: -1 });
aiUsageLogSchema.index({ feature: 1, createdAt: -1 });

const AIUsageLog: Model<IAIUsageLog> = mongoose.model<IAIUsageLog>(
  'AIUsageLog',
  aiUsageLogSchema
);
export default AIUsageLog;
