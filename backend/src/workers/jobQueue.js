const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const dbService = require('../services/dbService');
const { processImage } = require('../processors/sharpProcessor');
const { resolveSafePath, sanitizeFilename } = require('../utils/fileSecurity');

class JobQueue {
  constructor() {
    this.activeJobs = new Map(); // jobId -> { cancelled: boolean, state }
  }

  async enqueueJob({ imageIds, pipeline, outputConfig = {}, workerCount }) {
    const workers = Math.max(1, Math.min(8, parseInt(workerCount || config.limits.defaultWorkers, 10)));
    const jobId = `job_${uuidv4().slice(0, 8)}`;

    const images = [];
    for (const id of imageIds) {
      const img = await dbService.getImageById(id);
      if (img) images.push(img);
    }

    if (images.length === 0) {
      const err = new Error('No valid images found for processing');
      err.statusCode = 400;
      throw err;
    }

    const items = images.map((img) => ({
      imageId: img.imageId,
      filename: img.originalName,
      status: 'PENDING',
      progress: 0,
      durationMs: 0,
      outputFilename: null,
      outputStoredName: null,
      outputSize: 0,
      outputWidth: 0,
      outputHeight: 0,
      outputFormat: null,
      error: null,
    }));

    const jobDoc = {
      jobId,
      status: 'PENDING',
      progress: 0,
      totalFiles: items.length,
      processedFiles: 0,
      succeededFiles: 0,
      failedFiles: 0,
      workerCount: workers,
      pipeline,
      outputConfig,
      items,
      logs: [`[${new Date().toISOString()}] Job ${jobId} queued (${items.length} file(s), ${workers} worker(s))`],
      startedAt: new Date(),
      completedAt: null,
      totalDurationMs: 0,
    };

    await dbService.saveJob(jobDoc);

    const runtime = { cancelled: false, images, job: jobDoc };
    this.activeJobs.set(jobId, runtime);

    // Run asynchronously without blocking HTTP response
    setImmediate(() => this._runJob(jobId));

    return jobDoc;
  }

  async cancelJob(jobId) {
    const runtime = this.activeJobs.get(jobId);
    if (runtime) {
      runtime.cancelled = true;
      runtime.job.logs.push(`[${new Date().toISOString()}] Cancellation requested by user.`);
      await dbService.updateJob(jobId, { logs: runtime.job.logs });
      return true;
    }
    const existing = await dbService.getJobById(jobId);
    if (existing && (existing.status === 'PENDING' || existing.status === 'PROCESSING')) {
      await dbService.updateJob(jobId, { status: 'CANCELLED', completedAt: new Date() });
      return true;
    }
    return false;
  }

  async _runJob(jobId) {
    const runtime = this.activeJobs.get(jobId);
    if (!runtime) return;
    const { job, images } = runtime;
    const startTime = Date.now();

    job.status = 'PROCESSING';
    job.logs.push(`[${new Date().toISOString()}] Starting batch execution with ${job.workerCount} worker(s)...`);
    await dbService.updateJob(jobId, { status: 'PROCESSING', logs: job.logs });

    let nextIndex = 0;
    const context = {};
    if (job.outputConfig && job.outputConfig.watermarkImageId) {
      const wmImg = await dbService.getImageById(job.outputConfig.watermarkImageId);
      if (wmImg) {
        context.watermarkPath = resolveSafePath(config.storage.uploadDir, wmImg.storedName);
      }
    }

    const worker = async (workerIdx) => {
      while (true) {
        if (runtime.cancelled) return;
        const idx = nextIndex++;
        if (idx >= images.length) return;

        const img = images[idx];
        const item = job.items[idx];
        const itemStart = Date.now();

        item.status = 'PROCESSING';
        item.progress = 15;
        job.logs.push(`[W${workerIdx + 1}] Processing ${img.originalName}...`);
        await this._syncProgress(jobId, job);

        try {
          const inputPath = resolveSafePath(config.storage.uploadDir, img.storedName);
          const format = (job.outputConfig?.format || 'webp').toLowerCase();
          const ext = format === 'jpeg' ? 'jpg' : format;
          const prefix = sanitizeFilename(job.outputConfig?.prefix || '');
          const suffix = sanitizeFilename(job.outputConfig?.suffix || '');
          const baseStem = path.basename(sanitizeFilename(img.originalName), path.extname(img.originalName));
          const outputFilename = `${prefix === 'image' && !job.outputConfig?.prefix ? '' : prefix}${baseStem}${suffix === 'image' && !job.outputConfig?.suffix ? '' : suffix}.${ext}`;
          const outputStoredName = `${jobId}_${idx}_${outputFilename}`;
          const outputPath = resolveSafePath(config.storage.outputDir, outputStoredName);

          if (job.outputConfig?.conflictMode === 'skip' && fs.existsSync(outputPath)) {
            item.status = 'COMPLETED';
            item.progress = 100;
            item.durationMs = Date.now() - itemStart;
            item.outputFilename = outputFilename;
            item.outputStoredName = outputStoredName;
            job.succeededFiles += 1;
            job.processedFiles += 1;
            job.logs.push(`[W${workerIdx + 1}] Skipped existing ${outputFilename}`);
            await this._syncProgress(jobId, job);
            continue;
          }

          const info = await processImage({
            inputPath,
            outputPath,
            pipeline: job.pipeline || [],
            outputConfig: job.outputConfig || {},
            context,
          });

          item.status = 'COMPLETED';
          item.progress = 100;
          item.durationMs = Date.now() - itemStart;
          item.outputFilename = outputFilename;
          item.outputStoredName = outputStoredName;
          item.outputSize = info.size || fs.statSync(outputPath).size;
          item.outputWidth = info.width;
          item.outputHeight = info.height;
          item.outputFormat = info.format || format;

          job.succeededFiles += 1;
          job.processedFiles += 1;
          job.logs.push(
            `[W${workerIdx + 1}] Completed ${img.originalName} -> ${outputFilename} (${info.width}x${info.height}, ${item.durationMs}ms)`
          );
        } catch (err) {
          item.status = 'FAILED';
          item.progress = 100;
          item.durationMs = Date.now() - itemStart;
          item.error = err.message || 'Processing failed';

          job.failedFiles += 1;
          job.processedFiles += 1;
          job.logs.push(`[W${workerIdx + 1}] FAILED ${img.originalName}: ${item.error}`);
        }

        await this._syncProgress(jobId, job);
      }
    };

    const workerPromises = [];
    const poolSize = Math.min(job.workerCount, images.length);
    for (let i = 0; i < poolSize; i++) {
      workerPromises.push(worker(i));
    }

    await Promise.all(workerPromises);

    if (runtime.cancelled) {
      for (const item of job.items) {
        if (item.status === 'PENDING' || item.status === 'PROCESSING') {
          item.status = 'CANCELLED';
        }
      }
      job.status = 'CANCELLED';
      job.logs.push(`[${new Date().toISOString()}] Job ${jobId} cancelled.`);
    } else if (job.succeededFiles === 0 && job.failedFiles > 0) {
      job.status = 'FAILED';
      job.logs.push(`[${new Date().toISOString()}] Job ${jobId} finished with all items failed.`);
    } else {
      job.status = 'COMPLETED';
      job.logs.push(
        `[${new Date().toISOString()}] Job ${jobId} completed: ${job.succeededFiles} succeeded, ${job.failedFiles} failed in ${Date.now() - startTime}ms.`
      );
    }

    job.progress = 100;
    job.completedAt = new Date();
    job.totalDurationMs = Date.now() - startTime;

    await dbService.updateJob(jobId, {
      status: job.status,
      progress: job.progress,
      processedFiles: job.processedFiles,
      succeededFiles: job.succeededFiles,
      failedFiles: job.failedFiles,
      items: job.items,
      logs: job.logs,
      completedAt: job.completedAt,
      totalDurationMs: job.totalDurationMs,
    });

    this.activeJobs.delete(jobId);
  }

  async _syncProgress(jobId, job) {
    job.progress = Math.round((job.processedFiles / Math.max(1, job.totalFiles)) * 100);
    await dbService.updateJob(jobId, {
      progress: job.progress,
      processedFiles: job.processedFiles,
      succeededFiles: job.succeededFiles,
      failedFiles: job.failedFiles,
      items: job.items,
      logs: job.logs.slice(-200),
    });
  }
}

module.exports = new JobQueue();
