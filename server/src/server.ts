import app from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import { log } from './utils/logger';

async function main() {
  await connectDB();
  const server = app.listen(env.PORT, () => log('info', `API listening on port ${env.PORT}`, { env: env.NODE_ENV }));

  const shutdown = async () => {
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  log('error', 'Failed to start server', { message: err.message });
  process.exit(1);
});
