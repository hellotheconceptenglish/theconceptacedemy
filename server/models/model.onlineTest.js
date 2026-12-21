import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['mcq', 'fill_blank', 'short_answer'],
      required: true,
    },
    prompt: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1200,
    },
    marks: {
      type: Number,
      required: true,
      min: 0.5,
      max: 100,
      default: 1,
    },
    // MCQ fields
    options: {
      type: [String],
      default: [],
    },
    correctIndex: {
      type: Number,
      default: null,
      min: 0,
      max: 3,
    },
    // Fill in the Blanks field (comma-separated accepted answers supported)
    correctAnswer: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    // Optional rubric / hint visible strictly to teacher while grading short answers
    rubricNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: 600,
    },
  },
  { _id: true }
);

const registeredStudentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
  },
  { _id: false }
);

const onlineTestSchema = new mongoose.Schema(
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
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    startTime: {
      type: Date,
      required: true,
      index: true,
    },
    endTime: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 300,
      default: 30,
    },
    totalMarks: {
      type: Number,
      required: true,
      min: 1,
      default: 10,
    },
    questions: {
      type: [questionSchema],
      default: [],
    },
    registeredStudents: {
      type: [registeredStudentSchema],
      default: [],
    },
    marksPublished: {
      type: Boolean,
      default: false,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

onlineTestSchema.index({ startTime: -1, createdAt: -1 });
onlineTestSchema.index({ 'registeredStudents.email': 1 });

export const OnlineTest = mongoose.model('OnlineTest', onlineTestSchema);
