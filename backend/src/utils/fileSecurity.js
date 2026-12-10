const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function ensureDirectories(dirs) {
  for (const dir of Object.values(dirs)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Sanitize an incoming filename so it cannot escape target directories
 * or contain control characters.
 */
function sanitizeFilename(originalName) {
  const base = path.basename(String(originalName || 'image'));
  const cleaned = base
    .replace(/[^\w.\-() ]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/\.{2,}/g, '.');
  return cleaned || `image_${Date.now()}`;
}

/**
 * Generate a collision-free stored filename while preserving extension.
 */
function makeStoredFilename(originalName) {
  const sanitized = sanitizeFilename(originalName);
  const ext = path.extname(sanitized).toLowerCase();
  const stem = path.basename(sanitized, ext).slice(0, 64);
  const id = crypto.randomBytes(6).toString('hex');
  return `${stem}_${id}${ext}`;
}

/**
 * Verify that targetPath resolves strictly inside baseDir.
 */
function resolveSafePath(baseDir, filename) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, path.basename(filename));
  if (!resolvedTarget.startsWith(resolvedBase + path.sep) && resolvedTarget !== resolvedBase) {
    throw new Error('Invalid file path');
  }
  return resolvedTarget;
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

/**
 * Remove files older than maxAgeHours from a directory.
 */
function cleanupOldFiles(dirPath, maxAgeHours = 24) {
  if (!fs.existsSync(dirPath)) return 0;
  const cutoff = Date.now() - maxAgeHours * 60 * 60 * 1000;
  let removed = 0;
  for (const entry of fs.readdirSync(dirPath)) {
    const full = path.join(dirPath, entry);
    try {
      const stat = fs.statSync(full);
      if (stat.isFile() && stat.mtimeMs < cutoff) {
        fs.unlinkSync(full);
        removed += 1;
      }
    } catch {
      // Ignore transient stat/unlink errors during cleanup
    }
  }
  return removed;
}

module.exports = {
  ensureDirectories,
  sanitizeFilename,
  makeStoredFilename,
  resolveSafePath,
  formatBytes,
  cleanupOldFiles,
};
