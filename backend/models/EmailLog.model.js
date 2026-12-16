import mongoose from 'mongoose';

export const EMAIL_STATUSES = ['pending', 'sent', 'failed'];

const emailLogSchema = new mongoose.Schema(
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

const EmailLog = mongoose.model('EmailLog', emailLogSchema);
export default EmailLog;
