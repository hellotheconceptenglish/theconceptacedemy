import mongoose from 'mongoose';
import { COURSE_BOARDS } from './model.course.js';

const videoSchema = new mongoose.Schema(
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
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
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
    chapterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VideoChapter',
      default: null,
      index: true,
    },
    isStandalone: {
      type: Boolean,
      default: false,
    },
    isPaid: {
      type: Boolean,
      default: true,
    },
    feeLabel: {
      type: String,
      trim: true,
      default: '',
      maxlength: 60,
    },
    order: {
      type: Number,
      default: 0,
    },
    youtubeVideoId: {
      type: String,
      required: true,
      trim: true,
      select: false,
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
    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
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

videoSchema.index({ chapterId: 1, order: 1, createdAt: 1 });
videoSchema.index({ isStandalone: 1, isPublished: 1, createdAt: -1 });

export const Video = mongoose.model('Video', videoSchema);
