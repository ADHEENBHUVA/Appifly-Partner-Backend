import mongoose, { ClientSession } from 'mongoose';
export declare function connectDatabase(uri?: string): Promise<typeof mongoose>;
export declare function detectTransactionSupport(): Promise<boolean>;
export declare function isTransactionSupported(): boolean;
/**
 * Executes an operation inside a MongoDB multi-document ACID transaction
 * when connected to a replica set / mongos / Atlas cluster.
 * Falls back to direct execution only on standalone dev instances.
 */
export declare function runInTransaction<T>(fn: (session: ClientSession | null) => Promise<T>): Promise<T>;
export declare function disconnectDatabase(): Promise<void>;
