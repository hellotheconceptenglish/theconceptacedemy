import mongoose from 'mongoose';
import { COURSE_BOARDS } from './model.course.js';

const studyMaterialSchema = new mongoose.Schema(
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
    isFree: {
      type: Boolean,
      default: false,
    },
    feeLabel: {
      type: String,
      trim: true,
      default: '',
      maxlength: 60,
    },
    previewPages: {
      type: Number,
      default: 2,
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
      default: 'study-material.pdf',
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
    linkedToCourse: {
      type: Boolean,
      default: false,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
      index: true,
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

studyMaterialSchema.index({ isPublished: 1, createdAt: -1 });
studyMaterialSchema.index({ courseId: 1, isPublished: 1 });

export const StudyMaterial = mongoose.model('StudyMaterial', studyMaterialSchema);
