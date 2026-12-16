import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { seedIfEmpty } from './seed/seedData.js';

async function startServer() {
  const dbInfo = await connectDatabase({
    uri: env.mongodbUri,
    useInMemoryDb: env.useInMemoryDb,
  });

  if (dbInfo.inMemory) {
    await seedIfEmpty();
  }

  const app = createApp({ clientOrigin: env.clientOrigin });
  const server = app.listen(env.port, () => {
    console.log(
      `OpsPulse API listening on http://localhost:${env.port} (MongoDB: ${dbInfo.name}${dbInfo.inMemory ? ' [in-memory]' : ''})`
    );
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start OpsPulse API:', err.message);
  process.exit(1);
});
