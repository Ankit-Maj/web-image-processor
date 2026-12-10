const multer = require('multer');
const path = require('path');
const config = require('../config');
const { makeStoredFilename } = require('../utils/fileSecurity');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, config.storage.uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, makeStoredFilename(file.originalname));
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isAllowedExt = config.allowedExtensions.includes(ext);
  const isImageMime = String(file.mimetype || '').startsWith('image/');

  if (!isAllowedExt || !isImageMime) {
    const err = new Error(
      `Unsupported file type "${file.originalname}". Allowed formats: ${config.allowedExtensions.join(', ')}`
    );
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.limits.maxFileSizeMb * 1024 * 1024,
    files: config.limits.maxFilesPerUpload,
  },
});

module.exports = upload;
