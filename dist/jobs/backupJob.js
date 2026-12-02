import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import cron from 'node-cron';
import { env } from '../config/env.js';
export async function runDatabaseBackup() {
    const backupDir = path.resolve(process.cwd(), env.BACKUP_DIR);
    if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
    }
    const db = mongoose.connection.db;
    if (!db) {
        throw new Error('Database not connected');
    }
    const collections = await db.listCollections().toArray();
    const snapshot = {};
    for (const col of collections) {
        snapshot[col.name] = await db.collection(col.name).find({}).toArray();
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filePath = path.join(backupDir, `pms-backup-${stamp}.json`);
    await fs.promises.writeFile(filePath, JSON.stringify({ createdAt: new Date().toISOString(), collections: snapshot }, null, 2));
    // Retain last 14 backups
    const files = (await fs.promises.readdir(backupDir))
        .filter((f) => f.startsWith('pms-backup-') && f.endsWith('.json'))
        .sort()
        .reverse();
    for (const old of files.slice(14)) {
        await fs.promises.unlink(path.join(backupDir, old)).catch(() => undefined);
    }
    return { filePath, collectionsCount: collections.length };
}
export function startBackupScheduler() {
    if (env.NODE_ENV === 'test')
        return null;
    return cron.schedule(env.BACKUP_CRON, () => {
        runDatabaseBackup().catch((err) => {
            console.error('Scheduled backup failed:', err);
        });
    });
}
//# sourceMappingURL=backupJob.js.map