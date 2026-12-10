const path = require('path');
require('dotenv').config();

const ROOT_DIR = path.resolve(__dirname, '../..');

const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/imageforge',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  storage: {
    uploadDir: path.resolve(process.env.UPLOAD_DIR || path.join(ROOT_DIR, 'storage/uploads')),
    outputDir: path.resolve(process.env.OUTPUT_DIR || path.join(ROOT_DIR, 'storage/outputs')),
    thumbDir: path.resolve(process.env.THUMB_DIR || path.join(ROOT_DIR, 'storage/thumbnails')),
    tempDir: path.resolve(process.env.TEMP_DIR || path.join(ROOT_DIR, 'storage/temp')),
  },
  limits: {
    maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB || '25', 10),
    maxFilesPerUpload: parseInt(process.env.MAX_FILES_PER_UPLOAD || '50', 10),
    defaultWorkers: Math.max(1, Math.min(8, parseInt(process.env.MAX_WORKERS || '3', 10))),
    tempFileMaxAgeHours: parseInt(process.env.TEMP_FILE_MAX_AGE_HOURS || '24', 10),
  },
  allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.tif', '.gif', '.bmp'],
  supportedOutputFormats: ['png', 'jpeg', 'webp', 'tiff'],
};

module.exports = config;
