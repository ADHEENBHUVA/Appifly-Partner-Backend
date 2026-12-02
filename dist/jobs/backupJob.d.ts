export declare function runDatabaseBackup(): Promise<{
    filePath: string;
    collectionsCount: number;
}>;
export declare function startBackupScheduler(): {
    stop: () => void;
    start: () => void;
} | null;
