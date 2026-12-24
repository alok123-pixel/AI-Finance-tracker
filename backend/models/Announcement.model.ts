import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type AnnouncementTargetRole = 'all' | 'user' | 'admin';

export interface IAnnouncementDocument extends Document {
  title: string;
  message: string;
  targetRole: AnnouncementTargetRole;
  sendEmail: boolean;
  sendRealtime: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const announcementSchema = new Schema<IAnnouncementDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 2000,
    },
    targetRole: {
      type: String,
      enum: ['all', 'user', 'admin'],
      default: 'all',
      index: true,
    },
    sendEmail: {
      type: Boolean,
      default: false,
    },
    sendRealtime: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

announcementSchema.index({ createdAt: -1, targetRole: 1 });

const Announcement = mongoose.model<IAnnouncementDocument>(
  'Announcement',
  announcementSchema
);

export default Announcement;
