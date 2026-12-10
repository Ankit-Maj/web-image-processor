const express = require('express');
const cors = require('cors');
const config = require('./config');
const dbService = require('./services/dbService');
const apiRoutes = require('./routes/api');
const errorHandler = require('./middleware/errorHandler');
const { ensureDirectories, cleanupOldFiles } = require('./utils/fileSecurity');

function createApp() {
  ensureDirectories(config.storage);

  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '5mb' }));

  app.use('/api', apiRoutes);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  await dbService.connect();

  // Periodic cleanup of aged temp/output files
  setInterval(() => {
    cleanupOldFiles(config.storage.tempDir, config.limits.tempFileMaxAgeHours);
  }, 60 * 60 * 1000).unref();

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`[ImageForge] Backend API listening on port ${config.port} (${config.nodeEnv})`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, startServer };
