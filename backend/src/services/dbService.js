const mongoose = require('mongoose');
const config = require('../config');
const ImageFile = require('../models/ImageFile');
const ProcessingJob = require('../models/ProcessingJob');

class DbService {
  constructor() {
    this.connected = false;
    this.memoryImages = new Map();
    this.memoryJobs = new Map();
  }

  async connect() {
    try {
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 4000,
      });
      this.connected = true;
      console.log(`[DB] Connected to MongoDB: ${config.mongoUri}`);
    } catch (err) {
      this.connected = false;
      console.warn(`[DB] MongoDB unavailable (${err.message}). Using in-memory store for this session.`);
    }
  }

  isConnected() {
    return this.connected && mongoose.connection.readyState === 1;
  }

  async saveImage(doc) {
    if (this.isConnected()) {
      const created = await ImageFile.create(doc);
      return created.toObject();
    }
    const record = { ...doc, createdAt: new Date(), updatedAt: new Date() };
    this.memoryImages.set(doc.imageId, record);
    return record;
  }

  async listImages() {
    if (this.isConnected()) {
      return ImageFile.find().sort({ createdAt: -1 }).lean();
    }
    return Array.from(this.memoryImages.values()).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  }

  async getImageById(imageId) {
    if (this.isConnected()) {
      return ImageFile.findOne({ imageId }).lean();
    }
    return this.memoryImages.get(imageId) || null;
  }

  async deleteImageById(imageId) {
    if (this.isConnected()) {
      return ImageFile.findOneAndDelete({ imageId }).lean();
    }
    const existing = this.memoryImages.get(imageId) || null;
    this.memoryImages.delete(imageId);
    return existing;
  }

  async saveJob(doc) {
    if (this.isConnected()) {
      const created = await ProcessingJob.create(doc);
      return created.toObject();
    }
    const record = { ...doc, createdAt: new Date(), updatedAt: new Date() };
    this.memoryJobs.set(doc.jobId, record);
    return record;
  }

  async updateJob(jobId, patch) {
    if (this.isConnected()) {
      return ProcessingJob.findOneAndUpdate({ jobId }, { $set: patch }, { new: true }).lean();
    }
    const existing = this.memoryJobs.get(jobId);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date() };
    this.memoryJobs.set(jobId, updated);
    return updated;
  }

  async getJobById(jobId) {
    if (this.isConnected()) {
      return ProcessingJob.findOne({ jobId }).lean();
    }
    return this.memoryJobs.get(jobId) || null;
  }

  async listJobs(limit = 25) {
    if (this.isConnected()) {
      return ProcessingJob.find().sort({ createdAt: -1 }).limit(limit).lean();
    }
    return Array.from(this.memoryJobs.values())
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  }
}

module.exports = new DbService();
