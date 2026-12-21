import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    selectedIndex: {
      type: Number,
      default: null,
    },
    textAnswer: {
      type: String,
      trim: true,
      default: '',
      maxlength: 4000,
    },
    isAutoGraded: {
      type: Boolean,
      default: false,
    },
    isCorrect: {
      type: Boolean,
      default: null,
    },
    marksAwarded: {
      type: Number,
      default: null,
      min: 0,
    },
    feedback: {
      type: String,
      trim: true,
      default: '',
      maxlength: 600,
    },
  },
  { _id: false }
);

const testSubmissionSchema = new mongoose.Schema(
  {
    testId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OnlineTest',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'graded'],
      default: 'in_progress',
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    answers: {
      type: [answerSchema],
      default: [],
    },
    autoMarks: {
      type: Number,
      default: 0,
      min: 0,
    },
    manualMarks: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxMarks: {
      type: Number,
      default: 0,
      min: 0,
    },
    needsManualReview: {
      type: Boolean,
      default: false,
    },
    teacherRemarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    gradedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

testSubmissionSchema.index({ testId: 1, studentEmail: 1 }, { unique: true });

export const TestSubmission = mongoose.model('TestSubmission', testSubmissionSchema);
