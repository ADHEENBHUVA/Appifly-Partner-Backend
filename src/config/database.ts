import dns from 'dns';
import mongoose, { ClientSession } from 'mongoose';
import { env } from './env.js';

let supportsTransactions: boolean | null = null;

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<typeof mongoose> {
  if (uri.startsWith('mongodb+srv://')) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  await detectTransactionSupport();
  return conn;
}

export async function detectTransactionSupport(): Promise<boolean> {
  try {
    const admin = mongoose.connection.db?.admin();
    if (!admin) {
      supportsTransactions = false;
      return false;
    }
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return supportsTransactions;
  } catch {
    supportsTransactions = false;
    return false;
  }
}

export function isTransactionSupported(): boolean {
  return supportsTransactions === true;
}

/**
 * Executes an operation inside a MongoDB multi-document ACID transaction
 * when connected to a replica set / mongos / Atlas cluster.
 * Falls back to direct execution only on standalone dev instances.
 */
export async function runInTransaction<T>(
  fn: (session: ClientSession | null) => Promise<T>,
): Promise<T> {
  if (supportsTransactions === null) {
    await detectTransactionSupport();
  }

  if (!supportsTransactions) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function disconnectDatabase(): Promise<void> {
  supportsTransactions = null;
  await mongoose.disconnect();
}
