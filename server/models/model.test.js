import mongoose from 'mongoose';

const testResultSchema = new mongoose.Schema(
  {
    studentName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    marks: {
      type: Number,
      required: true,
      min: 0,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
  },
  { _id: false }
);

const testSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    board: {
      type: String,
      trim: true,
      default: 'All Boards',
      maxlength: 80,
    },
    subject: {
      type: String,
      trim: true,
      default: 'English Language & Literature',
      maxlength: 120,
    },
    testDate: {
      type: Date,
      default: Date.now,
    },
    totalMarks: {
      type: Number,
      required: true,
      min: 1,
      default: 50,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    questionPdfFilename: {
      type: String,
      default: null,
      select: false,
    },
    questionOriginalName: {
      type: String,
      default: '',
    },
    questionFileSize: {
      type: Number,
      default: 0,
    },
    answerPdfFilename: {
      type: String,
      default: null,
      select: false,
    },
    answerOriginalName: {
      type: String,
      default: '',
    },
    answerFileSize: {
      type: Number,
      default: 0,
    },
    results: {
      type: [testResultSchema],
      default: [],
    },
    showResultsPublicly: {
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

testSchema.index({ testDate: -1, createdAt: -1 });

export const Test = mongoose.model('Test', testSchema);
