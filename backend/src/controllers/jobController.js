const fs = require('fs');
const archiver = require('archiver');
const config = require('../config');
const dbService = require('../services/dbService');
const jobQueue = require('../workers/jobQueue');
const { resolveSafePath } = require('../utils/fileSecurity');

async function createJob(req, res, next) {
  try {
    const { imageIds, pipeline = [], outputConfig = {}, workerCount } = req.body || {};
    if (!Array.isArray(imageIds) || imageIds.length === 0) {
      return res.status(400).json({ error: 'At least one imageId must be selected.' });
    }
    if (!Array.isArray(pipeline)) {
      return res.status(400).json({ error: 'pipeline must be an array of transformation steps.' });
    }

    const format = (outputConfig.format || 'webp').toLowerCase();
    if (!config.supportedOutputFormats.includes(format)) {
      return res.status(400).json({
        error: `Unsupported output format "${format}". Supported: ${config.supportedOutputFormats.join(', ')}`,
      });
    }

    const job = await jobQueue.enqueueJob({
      imageIds,
      pipeline,
      outputConfig: { ...outputConfig, format },
      workerCount,
    });

    return res.status(202).json({ job });
  } catch (err) {
    next(err);
  }
}

async function listJobs(req, res, next) {
  try {
    const jobs = await dbService.listJobs(25);
    return res.json({ jobs });
  } catch (err) {
    next(err);
  }
}

async function getJob(req, res, next) {
  try {
    const job = await dbService.getJobById(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    return res.json({ job });
  } catch (err) {
    next(err);
  }
}

async function getJobProgress(req, res, next) {
  try {
    const job = await dbService.getJobById(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    return res.json({
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      totalFiles: job.totalFiles,
      processedFiles: job.processedFiles,
      succeededFiles: job.succeededFiles,
      failedFiles: job.failedFiles,
      workerCount: job.workerCount,
      totalDurationMs: job.totalDurationMs,
      items: job.items,
      logs: job.logs,
    });
  } catch (err) {
    next(err);
  }
}

async function cancelJob(req, res, next) {
  try {
    const cancelled = await jobQueue.cancelJob(req.params.id);
    if (!cancelled) {
      return res.status(404).json({ error: 'Active job not found or already completed' });
    }
    return res.json({ jobId: req.params.id, status: 'CANCELLING' });
  } catch (err) {
    next(err);
  }
}

async function downloadJobFile(req, res, next) {
  try {
    const job = await dbService.getJobById(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const { imageId, filename } = req.query;
    const item = job.items.find(
      (it) =>
        it.status === 'COMPLETED' &&
        it.outputStoredName &&
        ((imageId && it.imageId === imageId) ||
          (filename && it.outputFilename === filename) ||
          (!imageId && !filename))
    );

    if (!item) {
      return res.status(404).json({ error: 'Processed output file not found for this job' });
    }

    const filePath = resolveSafePath(config.storage.outputDir, item.outputStoredName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Output file missing from storage' });
    }

    return res.download(filePath, item.outputFilename);
  } catch (err) {
    next(err);
  }
}

async function downloadJobZip(req, res, next) {
  try {
    const job = await dbService.getJobById(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const completedItems = (job.items || []).filter(
      (it) => it.status === 'COMPLETED' && it.outputStoredName
    );
    if (completedItems.length === 0) {
      return res.status(400).json({ error: 'No completed output files available to archive' });
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="imageforge_${job.jobId}.zip"`);

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.on('error', (err) => next(err));
    archive.pipe(res);

    const usedNames = new Set();
    for (const item of completedItems) {
      const filePath = resolveSafePath(config.storage.outputDir, item.outputStoredName);
      if (fs.existsSync(filePath)) {
        let name = item.outputFilename;
        if (usedNames.has(name)) {
          name = `${item.imageId}_${name}`;
        }
        usedNames.add(name);
        archive.file(filePath, { name });
      }
    }

    await archive.finalize();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createJob,
  listJobs,
  getJob,
  getJobProgress,
  cancelJob,
  downloadJobFile,
  downloadJobZip,
};
