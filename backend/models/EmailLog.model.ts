import mongoose, { type Document, type Model, type Types } from 'mongoose';

export const EMAIL_STATUSES = ['pending', 'sent', 'failed'] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

export interface IEmailLog {
  userId?: Types.ObjectId;
  to: string;
  subject: string;
  templateName: string;
  status: EmailStatus;
  providerMessageId?: string;
  errorMessage?: string;
  attempts: number;
  sentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IEmailLogDocument extends IEmailLog, Document {}

const emailLogSchema = new mongoose.Schema<IEmailLogDocument>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    to: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    templateName: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: EMAIL_STATUSES,
      default: 'pending',
      index: true,
    },
    providerMessageId: {
      type: String,
    },
    errorMessage: {
      type: String,
      maxlength: 500,
    },
    attempts: {
      type: Number,
      default: 1,
      min: 1,
    },
    sentAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

emailLogSchema.index({ status: 1, createdAt: -1 });

const EmailLog: Model<IEmailLogDocument> = mongoose.model<IEmailLogDocument>(
  'EmailLog',
  emailLogSchema
);
export default EmailLog;
