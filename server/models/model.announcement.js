import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    category: {
      type: String,
      enum: ['Notice', 'Exam Update', 'Schedule', 'Result', 'Holiday', 'Admission'],
      default: 'Notice',
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    dateLabel: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

announcementSchema.index({ pinned: -1, createdAt: -1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
