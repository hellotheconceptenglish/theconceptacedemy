import mongoose from 'mongoose';

export const DEFAULT_SITE_SETTINGS = {
  phoneDisplay: '+91 97339 51297',
  whatsappNumber: '919733951297',
  email: 'hello.theconcept@yahoo.com',
  location: 'Medinipur, West Bengal',
  address: 'Station Road, Near Midnapore College Gate, Medinipur, West Bengal 721101',
  hours: 'Monday – Sunday: 7:00 AM – 8:30 PM (Sunday Mock Tests: 9:00 AM)',
  facebookUrl: '',
  instagramUrl: '',
};

const siteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    phoneDisplay: {
      type: String,
      trim: true,
      maxlength: 40,
      default: DEFAULT_SITE_SETTINGS.phoneDisplay,
    },
    whatsappNumber: {
      type: String,
      trim: true,
      maxlength: 20,
      default: DEFAULT_SITE_SETTINGS.whatsappNumber,
    },
    email: {
      type: String,
      trim: true,
      maxlength: 120,
      default: DEFAULT_SITE_SETTINGS.email,
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: DEFAULT_SITE_SETTINGS.location,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: DEFAULT_SITE_SETTINGS.address,
    },
    hours: {
      type: String,
      trim: true,
      maxlength: 200,
      default: DEFAULT_SITE_SETTINGS.hours,
    },
    facebookUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    instagramUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

export const SiteSettings = mongoose.model('SiteSettings', siteSettingsSchema);
