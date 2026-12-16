import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connect to MongoDB using the configured URI, or spin up an ephemeral
 * in-memory MongoDB instance when `useInMemoryDb` is enabled.
 */
export async function connectDatabase({ uri, useInMemoryDb = false }) {
  let targetUri = uri;

  if (useInMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    targetUri = memoryServer.getUri();
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 5000,
  });

  return {
    host: mongoose.connection.host,
    name: mongoose.connection.name,
    inMemory: Boolean(memoryServer),
  };
}

/**
 * Gracefully close Mongoose and any active in-memory MongoDB server.
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

/**
 * Return human-readable MongoDB connection state for health checks.
 */
export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    readyState: mongoose.connection.readyState,
    database: mongoose.connection.name || null,
    inMemory: Boolean(memoryServer),
  };
}
