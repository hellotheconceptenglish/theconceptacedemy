import mongoose from 'mongoose';

const videoEnrollmentSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: ['chapter', 'video'],
      required: true,
    },
    chapterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VideoChapter',
      default: null,
      index: true,
    },
    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Video',
      default: null,
      index: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: 200,
    },
    amountPaid: {
      type: Number,
      default: null,
      min: 0,
    },
    listedPrice: {
      type: Number,
      default: null,
      min: 0,
    },
    grantedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    grantedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

videoEnrollmentSchema.index(
  { email: 1, chapterId: 1 },
  { unique: true, partialFilterExpression: { targetType: 'chapter', chapterId: { $type: 'objectId' } } }
);
videoEnrollmentSchema.index(
  { email: 1, videoId: 1 },
  { unique: true, partialFilterExpression: { targetType: 'video', videoId: { $type: 'objectId' } } }
);

export const VideoEnrollment = mongoose.model('VideoEnrollment', videoEnrollmentSchema);
