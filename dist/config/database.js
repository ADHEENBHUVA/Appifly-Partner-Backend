import dns from 'dns';
import mongoose from 'mongoose';
import { env } from './env.js';
let supportsTransactions = null;
export async function connectDatabase(uri = env.MONGODB_URI) {
    if (uri.startsWith('mongodb+srv://')) {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(uri);
    await detectTransactionSupport();
    return conn;
}
export async function detectTransactionSupport() {
    try {
        const admin = mongoose.connection.db?.admin();
        if (!admin) {
            supportsTransactions = false;
            return false;
        }
        const hello = await admin.command({ hello: 1 });
        supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
        return supportsTransactions;
    }
    catch {
        supportsTransactions = false;
        return false;
    }
}
export function isTransactionSupported() {
    return supportsTransactions === true;
}
/**
 * Executes an operation inside a MongoDB multi-document ACID transaction
 * when connected to a replica set / mongos / Atlas cluster.
 * Falls back to direct execution only on standalone dev instances.
 */
export async function runInTransaction(fn) {
    if (supportsTransactions === null) {
        await detectTransactionSupport();
    }
    if (!supportsTransactions) {
        return fn(null);
    }
    const session = await mongoose.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            result = await fn(session);
        });
        return result;
    }
    finally {
        await session.endSession();
    }
}
export async function disconnectDatabase() {
    supportsTransactions = null;
    await mongoose.disconnect();
}
//# sourceMappingURL=database.js.map