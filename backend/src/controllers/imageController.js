const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const dbService = require('../services/dbService');
const { processImage } = require('../processors/sharpProcessor');
const { resolveSafePath, sanitizeFilename } = require('../utils/fileSecurity');

async function uploadImages(req, res, next) {
  try {
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'No image files were provided.' });
    }

    const uploaded = [];
    const errors = [];

    for (const file of files) {
      const filePath = resolveSafePath(config.storage.uploadDir, file.filename);
      try {
        const meta = await sharp(filePath, { failOn: 'none' }).metadata();
        if (!meta.width || !meta.height) {
          throw new Error('Could not read valid image dimensions.');
        }

        const imageId = `img_${uuidv4().slice(0, 8)}`;
        const thumbName = `${imageId}_thumb.webp`;
        const thumbPath = resolveSafePath(config.storage.thumbDir, thumbName);

        await sharp(filePath, { failOn: 'none' })
          .rotate()
          .resize(240, 240, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 75 })
          .toFile(thumbPath);

        const doc = await dbService.saveImage({
          imageId,
          originalName: sanitizeFilename(file.originalname),
          storedName: file.filename,
          mimeType: file.mimetype,
          format: meta.format || path.extname(file.originalname).replace('.', '').toLowerCase(),
          size: file.size,
          width: meta.width,
          height: meta.height,
          channels: meta.channels || 3,
          hasAlpha: Boolean(meta.hasAlpha),
          thumbName,
        });

        uploaded.push(doc);
      } catch (err) {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        errors.push({ filename: file.originalname, error: err.message });
      }
    }

    if (uploaded.length === 0) {
      return res.status(400).json({
        error: errors[0]?.error || 'All uploaded files failed validation.',
        errors,
      });
    }

    return res.status(201).json({ uploaded, errors });
  } catch (err) {
    next(err);
  }
}

async function listImages(req, res, next) {
  try {
    const images = await dbService.listImages();
    return res.json({ images });
  } catch (err) {
    next(err);
  }
}

async function getImageFile(req, res, next) {
  try {
    const { id } = req.params;
    const variant = req.query.variant === 'thumb' ? 'thumb' : 'original';
    const image = await dbService.getImageById(id);
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    const dir = variant === 'thumb' ? config.storage.thumbDir : config.storage.uploadDir;
    const filename = variant === 'thumb' ? image.thumbName : image.storedName;
    const filePath = resolveSafePath(dir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Image file missing from storage' });
    }

    return res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
}

async function deleteImage(req, res, next) {
  try {
    const { id } = req.params;
    const deleted = await dbService.deleteImageById(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Image not found' });
    }

    const origPath = resolveSafePath(config.storage.uploadDir, deleted.storedName);
    const thumbPath = resolveSafePath(config.storage.thumbDir, deleted.thumbName);
    if (fs.existsSync(origPath)) fs.unlinkSync(origPath);
    if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);

    return res.json({ deleted: id });
  } catch (err) {
    next(err);
  }
}

async function previewImage(req, res, next) {
  try {
    const { imageId, pipeline = [], outputConfig = {} } = req.body || {};
    if (!imageId) {
      return res.status(400).json({ error: 'imageId is required for preview' });
    }

    const image = await dbService.getImageById(imageId);
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    const inputPath = resolveSafePath(config.storage.uploadDir, image.storedName);
    if (!fs.existsSync(inputPath)) {
      return res.status(404).json({ error: 'Source image file not found on disk' });
    }

    const context = {};
    if (outputConfig.watermarkImageId) {
      const wmImg = await dbService.getImageById(outputConfig.watermarkImageId);
      if (wmImg) {
        context.watermarkPath = resolveSafePath(config.storage.uploadDir, wmImg.storedName);
      }
    }

    const start = Date.now();
    // For browser preview, encode TIFF as PNG so <img> can render it, while reporting target format
    const targetFormat = (outputConfig.format || 'webp').toLowerCase();
    const previewFormat = targetFormat === 'tiff' ? 'png' : targetFormat;

    const { data, info } = await processImage({
      inputPath,
      outputPath: null,
      pipeline,
      outputConfig: { ...outputConfig, format: previewFormat },
      context,
    });

    const mime = previewFormat === 'jpeg' ? 'image/jpeg' : `image/${previewFormat}`;
    const dataUrl = `data:${mime};base64,${data.toString('base64')}`;

    return res.json({
      dataUrl,
      width: info.width,
      height: info.height,
      size: data.length,
      format: targetFormat,
      durationMs: Date.now() - start,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  uploadImages,
  listImages,
  getImageFile,
  deleteImage,
  previewImage,
};
