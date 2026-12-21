import mongoose, { type Document, type Model, type Types } from 'mongoose';

export const AI_MAX_STORED_MESSAGES = 40;

export interface IAIMessage {
  role: 'user' | 'assistant';
  content: string;
  promptVersion?: string;
  createdAt: Date;
}

export interface IAIConversation {
  userId: Types.ObjectId;
  title: string;
  messages: IAIMessage[];
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAIConversationDocument extends IAIConversation, Document {}

const aiMessageSchema = new mongoose.Schema<IAIMessage>(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 6000,
    },
    promptVersion: {
      type: String,
      maxlength: 20,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const aiConversationSchema = new mongoose.Schema<IAIConversationDocument>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Finance Assistant Chat',
    },
    messages: {
      type: [aiMessageSchema],
      default: [],
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

aiConversationSchema.index({ userId: 1, lastMessageAt: -1 });

const AIConversation: Model<IAIConversationDocument> =
  mongoose.model<IAIConversationDocument>('AIConversation', aiConversationSchema);
export default AIConversation;
