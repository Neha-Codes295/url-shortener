const mongoose = require('mongoose');

const clickSchema = new mongoose.Schema({
  shortCode: {
    type: String,
    required: true,
    index: true,
  },
  ip: {
    type: String,
    default: null,
  },
  device: {
    type: String,
    default: 'desktop',
  },
  browser: {
    type: String,
    default: null,
  },
  referrer: {
    type: String,
    default: 'direct',
  },
  country: {
    type: String,
    default: null,
  },
  os: {
    type: String,
    default: null,
  },
  userAgent: {
    type: String,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
}, {
  timestamps: false,
});

clickSchema.index({ shortCode: 1, createdAt: -1 });
clickSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Click', clickSchema);
