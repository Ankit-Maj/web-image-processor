const express = require('express');
const os = require('os');
const config = require('../config');
const dbService = require('../services/dbService');
const upload = require('../middleware/upload');
const imageController = require('../controllers/imageController');
const jobController = require('../controllers/jobController');

const router = express.Router();

router.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    status: 'ok',
    service: 'imageforge-backend',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      connected: dbService.isConnected(),
      mode: dbService.isConnected() ? 'mongodb' : 'in-memory',
    },
    system: {
      platform: os.platform(),
      cpus: os.cpus().length,
      loadAvg: os.loadavg(),
      memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    },
    limits: {
      maxFileSizeMb: config.limits.maxFileSizeMb,
      defaultWorkers: config.limits.defaultWorkers,
    },
  });
});

// Image routes
router.post('/upload', upload.array('images', config.limits.maxFilesPerUpload), imageController.uploadImages);
router.get('/images', imageController.listImages);
router.get('/images/:id/file', imageController.getImageFile);
router.delete('/images/:id', imageController.deleteImage);
router.post('/preview', imageController.previewImage);

// Job routes
router.post('/jobs', jobController.createJob);
router.get('/jobs', jobController.listJobs);
router.get('/jobs/:id', jobController.getJob);
router.get('/jobs/:id/progress', jobController.getJobProgress);
router.post('/jobs/:id/cancel', jobController.cancelJob);
router.get('/jobs/:id/download', jobController.downloadJobFile);
router.get('/jobs/:id/download-all', jobController.downloadJobZip);

module.exports = router;
