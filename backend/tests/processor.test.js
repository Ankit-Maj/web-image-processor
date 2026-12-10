const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const sharp = require('sharp');

const { processImage } = require('../src/processors/sharpProcessor');
const { sanitizeFilename, resolveSafePath } = require('../src/utils/fileSecurity');
const { createApp } = require('../src/server');

test('sanitizeFilename strips directory traversal and unsafe characters', () => {
  assert.equal(sanitizeFilename('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeFilename('my photo (1)?.png'), 'my_photo_(1)_.png');
});

test('resolveSafePath prevents escaping base directory', () => {
  const base = path.resolve('/tmp/imageforge');
  const safe = resolveSafePath(base, '../secret.txt');
  assert.ok(safe.startsWith(base));
  assert.equal(path.basename(safe), 'secret.txt');
});

test('sharpProcessor executes multi-step pipeline in order', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'imgforge-test-'));
  const inputPath = path.join(tmpDir, 'input.png');
  const outputPath = path.join(tmpDir, 'output.webp');

  await sharp({
    create: {
      width: 400,
      height: 300,
      channels: 3,
      background: { r: 220, g: 120, b: 60 },
    },
  })
    .png()
    .toFile(inputPath);

  const info = await processImage({
    inputPath,
    outputPath,
    pipeline: [
      { id: '1', type: 'resizeExact', enabled: true, params: { width: 200, height: 150, fit: 'fill' } },
      { id: '2', type: 'grayscale', enabled: true, params: {} },
      { id: '3', type: 'brightness', enabled: true, params: { value: 1.1 } },
      { id: '4', type: 'sharpen', enabled: true, params: { sigma: 1.2 } },
      { id: '5', type: 'textWatermark', enabled: true, params: { text: 'TEST', opacity: 0.5 } },
    ],
    outputConfig: { format: 'webp', quality: 80 },
  });

  assert.equal(info.width, 200);
  assert.equal(info.height, 150);
  assert.equal(info.format, 'webp');
  assert.ok(fs.existsSync(outputPath));

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Express /api/health endpoint returns ok', async () => {
  const app = createApp();
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'imageforge-backend');
  } finally {
    server.close();
  }
});
