import mongoose from 'mongoose';

const materialEnrollmentSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    materialId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudyMaterial',
      required: true,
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

materialEnrollmentSchema.index({ email: 1, materialId: 1 }, { unique: true });

export const MaterialEnrollment = mongoose.model('MaterialEnrollment', materialEnrollmentSchema);
