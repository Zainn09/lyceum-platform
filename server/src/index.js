import { createApp, loadConfig } from './app.js';

const config = loadConfig();
const { server, db } = createApp(config);

server.listen(config.port, () => {
  console.log(`Lyceum is listening on ${config.publicUrl} (port ${config.port})`);
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
