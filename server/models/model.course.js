import mongoose from 'mongoose';

export const COURSE_BOARDS = [
  'ICSE',
  'ISC',
  'CBSE',
  'West Bengal Board',
  'Specialised Grammar',
  'Exercise-Based Learning',
  'Competitive Edge',
];

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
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
      default: 'Contact for fee',
      maxlength: 60,
    },
    previewPages: {
      type: Number,
      default: 3,
      min: 1,
      max: 50,
    },
    totalPages: {
      type: Number,
      default: 1,
      min: 1,
    },
    pdfFilename: {
      type: String,
      required: true,
      select: false,
    },
    originalFilename: {
      type: String,
      default: 'course.pdf',
    },
    fileSizeBytes: {
      type: Number,
      default: 0,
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

courseSchema.index({ isPublished: 1, createdAt: -1 });

export const Course = mongoose.model('Course', courseSchema);
