const mongoose = require('mongoose');

const JobItemSchema = new mongoose.Schema(
  {
    imageId: { type: String, required: true },
    filename: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'],
      default: 'PENDING',
    },
    progress: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    outputFilename: { type: String, default: null },
    outputStoredName: { type: String, default: null },
    outputSize: { type: Number, default: 0 },
    outputWidth: { type: Number, default: 0 },
    outputHeight: { type: Number, default: 0 },
    outputFormat: { type: String, default: null },
    error: { type: String, default: null },
  },
  { _id: false }
);

const ProcessingJobSchema = new mongoose.Schema(
  {
    jobId: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'],
      default: 'PENDING',
    },
    progress: { type: Number, default: 0 },
    totalFiles: { type: Number, required: true },
    processedFiles: { type: Number, default: 0 },
    succeededFiles: { type: Number, default: 0 },
    failedFiles: { type: Number, default: 0 },
    workerCount: { type: Number, default: 3 },
    pipeline: { type: [mongoose.Schema.Types.Mixed], default: [] },
    outputConfig: { type: mongoose.Schema.Types.Mixed, default: {} },
    items: { type: [JobItemSchema], default: [] },
    logs: { type: [String], default: [] },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    totalDurationMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProcessingJob', ProcessingJobSchema);
