const mongoose = require('mongoose');

const urlSchema = new mongoose.Schema({
  originalUrl: {
    type: String,
    required: [true, 'Original URL is required'],
    trim: true,
    validate: {
      validator: function(v) {
        return /^https?:\/\/.+/.test(v);
      },
      message: 'Invalid URL format. Must start with http:// or https://'
    }
  },
  shortId: {
    type: String,
    required: true,
    unique: true,
    index: true,
    trim: true,
    minlength: [4, 'Short ID must be at least 4 characters'],
    maxlength: [20, 'Short ID must be at most 20 characters'],
  },
  customAlias: {
    type: String,
    default: null,
    sparse: true,
    trim: true,
    lowercase: true,
    match: [/^[a-z0-9_-]+$/, 'Custom alias can only contain lowercase letters, numbers, hyphens, and underscores'],
  },
  expiresAt: {
    type: Date,
    default: null,
    index: { expireAfterSeconds: 0 },
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true,
  },
  createdBy: {
    type: String,
    default: null,
  },
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

urlSchema.index({ shortId: 1, isActive: 1 });
urlSchema.index({ originalUrl: 1 });
urlSchema.index({ createdAt: -1 });

urlSchema.virtual('shortUrl').get(function() {
  return `${process.env.BASE_URL || 'http://localhost:5000'}/${this.shortId}`;
});

urlSchema.methods.isExpired = function() {
  if (!this.expiresAt) return false;
  return new Date() > this.expiresAt;
};

urlSchema.statics.findActiveByShortId = function(shortId) {
  return this.findOne({ 
    shortId, 
    isActive: true,
    $or: [
      { expiresAt: null },
      { expiresAt: { $gt: new Date() } }
    ]
  });
};

module.exports = mongoose.model('Url', urlSchema);
