import mongoose from 'mongoose';

const attendanceRecordSchema = new mongoose.Schema(
  {
    studentEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'late'],
      default: 'present',
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: 160,
    },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      unique: true,
      trim: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    batchLabel: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    records: {
      type: [attendanceRecordSchema],
      default: [],
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

attendanceSchema.index({ date: -1 });
attendanceSchema.index({ 'records.studentEmail': 1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
