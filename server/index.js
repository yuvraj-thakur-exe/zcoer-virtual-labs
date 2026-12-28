/**
 * ZCOER Virtual Labs — Server Entrypoint
 */
const config = require('./config');
const { createApp } = require('./app');
const cache = require('./services/redis');

const app = createApp();

const server = app.listen(config.port, '0.0.0.0', 2048, () => {
  console.log(`ZCOER Virtual Labs listening on http://localhost:${config.port}`);
  console.log(`PC-First Offline Storage: SQLite + Automatic Service Worker Cache`);
});

function shutdown() {
  cache.close().finally(() => {
    server.close(() => process.exit(0));
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
