const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function hexToRgb(hex) {
  const clean = String(hex || '#000000').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function gravityToCoords(gravity, width, height, boxW, boxH, margin = 24) {
  const map = {
    northwest: { x: margin, y: margin },
    north: { x: Math.round((width - boxW) / 2), y: margin },
    northeast: { x: Math.max(margin, width - boxW - margin), y: margin },
    west: { x: margin, y: Math.round((height - boxH) / 2) },
    center: { x: Math.round((width - boxW) / 2), y: Math.round((height - boxH) / 2) },
    east: { x: Math.max(margin, width - boxW - margin), y: Math.round((height - boxH) / 2) },
    southwest: { x: margin, y: Math.max(margin, height - boxH - margin) },
    south: { x: Math.round((width - boxW) / 2), y: Math.max(margin, height - boxH - margin) },
    southeast: { x: Math.max(margin, width - boxW - margin), y: Math.max(margin, height - boxH - margin) },
  };
  return map[gravity] || map.southeast;
}

/**
 * Apply raw pixel manipulation helper using Sharp raw buffer.
 */
async function applyRawPixelTransform(pipeline, fn) {
  const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  fn(data, info);
  return sharp(data, {
    raw: {
      width: info.width,
      height: info.height,
      channels: info.channels,
    },
  });
}

/**
 * Apply a single transformation step to a Sharp instance.
 * Returns a fresh Sharp instance (and materializes when dimensions are needed).
 */
async function applyStep(instance, step, context = {}) {
  if (!step || step.enabled === false) return instance;
  const params = step.params || {};

  // Helper to get current dimensions after prior geometry ops
  const getDims = async (inst) => {
    const buf = await inst.toBuffer({ resolveWithObject: true });
    return {
      inst: sharp(buf.data),
      width: buf.info.width,
      height: buf.info.height,
    };
  };

  switch (step.type) {
    // ── GEOMETRY ───────────────────────────────────────────────
    case 'resizeExact': {
      const width = clamp(parseInt(params.width || 800, 10), 1, 10000);
      const height = clamp(parseInt(params.height || 600, 10), 1, 10000);
      return instance.resize(width, height, { fit: params.fit || 'fill' });
    }

    case 'resizePercent': {
      const pct = clamp(parseFloat(params.percent || 50), 5, 400);
      const { inst, width, height } = await getDims(instance);
      const newW = Math.max(1, Math.round((width * pct) / 100));
      const newH = Math.max(1, Math.round((height * pct) / 100));
      return inst.resize(newW, newH);
    }

    case 'resizeFit': {
      const maxWidth = clamp(parseInt(params.maxWidth || 1920, 10), 1, 10000);
      const maxHeight = clamp(parseInt(params.maxHeight || 1080, 10), 1, 10000);
      return instance.resize(maxWidth, maxHeight, {
        fit: 'inside',
        withoutEnlargement: params.withoutEnlargement !== false,
      });
    }

    case 'crop': {
      const { inst, width, height } = await getDims(instance);
      const left = clamp(parseInt(params.left || 0, 10), 0, Math.max(0, width - 1));
      const top = clamp(parseInt(params.top || 0, 10), 0, Math.max(0, height - 1));
      const cropW = clamp(parseInt(params.width || width, 10), 1, width - left);
      const cropH = clamp(parseInt(params.height || height, 10), 1, height - top);
      return inst.extract({ left, top, width: cropW, height: cropH });
    }

    case 'centerCrop': {
      const { inst, width, height } = await getDims(instance);
      const targetW = clamp(parseInt(params.width || Math.round(width * 0.8), 10), 1, width);
      const targetH = clamp(parseInt(params.height || Math.round(height * 0.8), 10), 1, height);
      const left = Math.max(0, Math.floor((width - targetW) / 2));
      const top = Math.max(0, Math.floor((height - targetH) / 2));
      return inst.extract({ left, top, width: targetW, height: targetH });
    }

    case 'rotate': {
      const angle = parseFloat(params.angle || 0);
      const background = params.background || '#111315';
      return instance.rotate(angle, { background });
    }

    case 'flipH':
      return instance.flop();

    case 'flipV':
      return instance.flip();

    case 'padding': {
      const top = clamp(parseInt(params.top ?? params.all ?? 20, 10), 0, 2000);
      const right = clamp(parseInt(params.right ?? params.all ?? 20, 10), 0, 2000);
      const bottom = clamp(parseInt(params.bottom ?? params.all ?? 20, 10), 0, 2000);
      const left = clamp(parseInt(params.left ?? params.all ?? 20, 10), 0, 2000);
      const background = params.color || '#111315';
      return instance.extend({ top, right, bottom, left, background });
    }

    case 'aspectRatio': {
      const ratioStr = String(params.ratio || '16:9');
      const [rw, rh] = ratioStr.split(':').map((n) => parseFloat(n) || 1);
      const targetRatio = rw / rh;
      const mode = params.mode === 'pad' ? 'contain' : 'cover';
      const { inst, width, height } = await getDims(instance);
      let newW = width;
      let newH = height;
      if (width / height > targetRatio) {
        if (mode === 'cover') {
          newW = Math.max(1, Math.round(height * targetRatio));
        } else {
          newH = Math.max(1, Math.round(width / targetRatio));
        }
      } else {
        if (mode === 'cover') {
          newH = Math.max(1, Math.round(width / targetRatio));
        } else {
          newW = Math.max(1, Math.round(height * targetRatio));
        }
      }
      return inst.resize(newW, newH, {
        fit: mode,
        background: params.background || '#111315',
      });
    }

    // ── COLOR & TONE ───────────────────────────────────────────
    case 'grayscale':
      return instance.grayscale();

    case 'sepia':
      return instance.recomb([
        [0.393, 0.769, 0.189],
        [0.349, 0.686, 0.168],
        [0.272, 0.534, 0.131],
      ]);

    case 'invert':
      return instance.negate({ alpha: false });

    case 'brightness': {
      const value = clamp(parseFloat(params.value ?? 1.15), 0.1, 3.0);
      return instance.modulate({ brightness: value });
    }

    case 'contrast': {
      const factor = clamp(parseFloat(params.value ?? 1.25), 0.2, 3.0);
      const offset = 128 * (1 - factor);
      return instance.linear(factor, offset);
    }

    case 'saturation': {
      const value = clamp(parseFloat(params.value ?? 1.3), 0, 3.0);
      return instance.modulate({ saturation: value });
    }

    case 'hue': {
      const angle = clamp(parseInt(params.angle ?? 30, 10), -180, 180);
      return instance.modulate({ hue: angle });
    }

    case 'gamma': {
      const value = clamp(parseFloat(params.value ?? 2.2), 1.0, 3.0);
      return instance.gamma(value);
    }

    case 'colorBalance': {
      const r = clamp(parseFloat(params.red ?? 1.0), 0.2, 2.0);
      const g = clamp(parseFloat(params.green ?? 1.0), 0.2, 2.0);
      const b = clamp(parseFloat(params.blue ?? 1.0), 0.2, 2.0);
      return instance.recomb([
        [r, 0, 0],
        [0, g, 0],
        [0, 0, b],
      ]);
    }

    case 'channelSelect': {
      const channel = params.channel || 'red';
      const idx = channel === 'green' ? 1 : channel === 'blue' ? 2 : 0;
      return instance.extractChannel(idx).toColourspace('srgb');
    }

    case 'threshold': {
      const value = clamp(parseInt(params.value ?? 128, 10), 0, 255);
      return instance.threshold(value);
    }

    case 'posterize': {
      const levels = clamp(parseInt(params.levels ?? 5, 10), 2, 16);
      const stepSize = 255 / (levels - 1);
      return applyRawPixelTransform(instance, (data, info) => {
        for (let i = 0; i < data.length; i += info.channels) {
          for (let c = 0; c < 3; c++) {
            data[i + c] = Math.round(Math.round(data[i + c] / stepSize) * stepSize);
          }
        }
      });
    }

    case 'solarize': {
      const threshold = clamp(parseInt(params.threshold ?? 128, 10), 0, 255);
      return applyRawPixelTransform(instance, (data, info) => {
        for (let i = 0; i < data.length; i += info.channels) {
          for (let c = 0; c < 3; c++) {
            if (data[i + c] > threshold) {
              data[i + c] = 255 - data[i + c];
            }
          }
        }
      });
    }

    case 'tint': {
      const color = params.color || '#C5F467';
      return instance.tint(color);
    }

    case 'temperature': {
      // Positive = warmer (+R, -B), Negative = cooler (-R, +B)
      const amount = clamp(parseFloat(params.value ?? 20), -100, 100) / 100;
      const rGain = 1 + amount * 0.25;
      const bGain = 1 - amount * 0.25;
      return instance.recomb([
        [rGain, 0, 0],
        [0, 1, 0],
        [0, 0, bGain],
      ]);
    }

    case 'autoLevels':
      return instance.normalize();

    // ── FILTERS & EFFECTS ──────────────────────────────────────
    case 'gaussianBlur': {
      const sigma = clamp(parseFloat(params.sigma ?? 3.0), 0.3, 50);
      return instance.blur(sigma);
    }

    case 'boxBlur': {
      const radius = clamp(parseInt(params.radius ?? 3, 10), 3, 7);
      const size = radius >= 5 ? 5 : 3;
      const kernel = new Array(size * size).fill(1);
      return instance.convolve({
        width: size,
        height: size,
        kernel,
        scale: size * size,
      });
    }

    case 'sharpen': {
      const sigma = clamp(parseFloat(params.sigma ?? 1.5), 0.5, 10);
      return instance.sharpen({ sigma });
    }

    case 'edgeDetect':
      return instance.grayscale().convolve({
        width: 3,
        height: 3,
        kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1],
      });

    case 'emboss':
      return instance.convolve({
        width: 3,
        height: 3,
        kernel: [-2, -1, 0, -1, 1, 1, 0, 1, 2],
        offset: 128,
      });

    case 'pixelate': {
      const blockSize = clamp(parseInt(params.blockSize ?? 12, 10), 2, 100);
      const { inst, width, height } = await getDims(instance);
      const smallW = Math.max(1, Math.round(width / blockSize));
      const smallH = Math.max(1, Math.round(height / blockSize));
      const down = await inst.resize(smallW, smallH, { kernel: 'nearest' }).toBuffer();
      return sharp(down).resize(width, height, { kernel: 'nearest' });
    }

    case 'noise': {
      const intensity = clamp(parseInt(params.intensity ?? 25, 10), 1, 100);
      return applyRawPixelTransform(instance, (data, info) => {
        for (let i = 0; i < data.length; i += info.channels) {
          const n = (Math.random() - 0.5) * 2 * intensity;
          for (let c = 0; c < 3; c++) {
            data[i + c] = clamp(Math.round(data[i + c] + n), 0, 255);
          }
        }
      });
    }

    case 'vignette': {
      const strength = clamp(parseFloat(params.strength ?? 0.65), 0.1, 1.0);
      const { inst, width, height } = await getDims(instance);
      const svg = `
        <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="v" cx="50%" cy="50%" r="70%">
              <stop offset="45%" stop-color="black" stop-opacity="0"/>
              <stop offset="100%" stop-color="black" stop-opacity="${strength}"/>
            </radialGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#v)"/>
        </svg>`;
      return inst.composite([{ input: Buffer.from(svg), blend: 'over' }]);
    }

    case 'duotone': {
      const dark = hexToRgb(params.darkColor || '#111315');
      const light = hexToRgb(params.lightColor || '#C5F467');
      return applyRawPixelTransform(instance, (data, info) => {
        for (let i = 0; i < data.length; i += info.channels) {
          const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
          data[i] = Math.round(dark.r + (light.r - dark.r) * lum);
          data[i + 1] = Math.round(dark.g + (light.g - dark.g) * lum);
          data[i + 2] = Math.round(dark.b + (light.b - dark.b) * lum);
        }
      });
    }

    // ── WATERMARKS & COMPOSITION ───────────────────────────────
    case 'textWatermark': {
      const text = params.text || 'IMAGEFORGE';
      const opacity = clamp(parseFloat(params.opacity ?? 0.65), 0.05, 1);
      const fontSize = clamp(parseInt(params.fontSize ?? 32, 10), 10, 200);
      const color = params.color || '#FFFFFF';
      const position = params.position || 'southeast';
      const { inst, width, height } = await getDims(instance);
      const estW = Math.min(width - 20, Math.max(100, Math.round(text.length * fontSize * 0.65)));
      const estH = Math.round(fontSize * 1.4);
      const { x, y } = gravityToCoords(position, width, height, estW, estH, 24);
      const svg = `
        <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
          <text x="${x}" y="${y + fontSize}" font-family="monospace, sans-serif" font-size="${fontSize}" font-weight="bold" fill="${escapeXml(color)}" fill-opacity="${opacity}">${escapeXml(text)}</text>
        </svg>`;
      return inst.composite([{ input: Buffer.from(svg), blend: 'over' }]);
    }

    case 'imageWatermark': {
      const watermarkPath = context.watermarkPath;
      if (!watermarkPath || !fs.existsSync(watermarkPath)) {
        return instance;
      }
      const opacity = clamp(parseFloat(params.opacity ?? 0.6), 0.05, 1);
      const scale = clamp(parseFloat(params.scale ?? 0.2), 0.05, 0.8);
      const position = params.position || 'southeast';
      const { inst, width, height } = await getDims(instance);
      const targetWmW = Math.max(24, Math.round(width * scale));
      const wmBuf = await sharp(watermarkPath)
        .resize(targetWmW)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      for (let i = 3; i < wmBuf.data.length; i += 4) {
        wmBuf.data[i] = Math.round(wmBuf.data[i] * opacity);
      }

      const wmPng = await sharp(wmBuf.data, {
        raw: { width: wmBuf.info.width, height: wmBuf.info.height, channels: 4 },
      })
        .png()
        .toBuffer();

      const { x, y } = gravityToCoords(position, width, height, wmBuf.info.width, wmBuf.info.height, 24);
      return inst.composite([{ input: wmPng, left: Math.max(0, x), top: Math.max(0, y), blend: 'over' }]);
    }

    case 'frameOverlay': {
      const borderWidth = clamp(parseInt(params.width ?? 16, 10), 2, 200);
      const color = params.color || '#C5F467';
      const { inst, width, height } = await getDims(instance);
      const svg = `
        <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
          <rect x="${borderWidth / 2}" y="${borderWidth / 2}" width="${Math.max(1, width - borderWidth)}" height="${Math.max(1, height - borderWidth)}" fill="none" stroke="${escapeXml(color)}" stroke-width="${borderWidth}"/>
        </svg>`;
      return inst.composite([{ input: Buffer.from(svg), blend: 'over' }]);
    }

    default:
      return instance;
  }
}

/**
 * Execute an entire pipeline on an input file and write to outputPath (or return Buffer if outputPath is null).
 */
async function processImage({ inputPath, outputPath = null, pipeline = [], outputConfig = {}, context = {} }) {
  let instance = sharp(inputPath, { failOn: 'none' }).rotate(); // auto-orient EXIF unless overridden

  for (const step of pipeline) {
    if (step && step.enabled !== false) {
      instance = await applyStep(instance, step, context);
    }
  }

  if (outputConfig.preserveMetadata) {
    instance = instance.withMetadata();
  }

  const format = (outputConfig.format || 'webp').toLowerCase();
  const quality = clamp(parseInt(outputConfig.quality ?? 85, 10), 1, 100);

  switch (format) {
    case 'jpeg':
    case 'jpg':
      instance = instance.jpeg({ quality, mozjpeg: true });
      break;
    case 'png':
      instance = instance.png({ compressionLevel: Math.round((100 - quality) / 11) });
      break;
    case 'tiff':
      instance = instance.tiff({ quality });
      break;
    case 'webp':
    default:
      instance = instance.webp({ quality });
      break;
  }

  if (outputPath) {
    const info = await instance.toFile(outputPath);
    return info;
  }
  return instance.toBuffer({ resolveWithObject: true });
}

module.exports = {
  applyStep,
  processImage,
};
