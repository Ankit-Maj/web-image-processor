const mongoose = require('mongoose');

const ImageFileSchema = new mongoose.Schema(
  {
    imageId: { type: String, required: true, unique: true, index: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    format: { type: String, required: true },
    size: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    channels: { type: Number, default: 3 },
    hasAlpha: { type: Boolean, default: false },
    thumbName: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ImageFile', ImageFileSchema);
