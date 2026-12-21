import mongoose from 'mongoose';
import { COURSE_BOARDS } from './model.course.js';

const videoChapterSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    subtitle: {
      type: String,
      trim: true,
      default: '',
      maxlength: 240,
    },
    board: {
      type: String,
      enum: COURSE_BOARDS,
      default: 'ICSE',
    },
    level: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
    },
    feeLabel: {
      type: String,
      trim: true,
      default: '',
      maxlength: 60,
    },
    isPaid: {
      type: Boolean,
      default: true,
    },
    firstVideoFree: {
      type: Boolean,
      default: false,
    },
    thumbnailUrl: {
      type: String,
      trim: true,
      default: '',
    },
    thumbnailPublicId: {
      type: String,
      trim: true,
      default: '',
      select: false,
    },
    order: {
      type: Number,
      default: 0,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

videoChapterSchema.index({ isPublished: 1, order: 1, createdAt: -1 });

export const VideoChapter = mongoose.model('VideoChapter', videoChapterSchema);
