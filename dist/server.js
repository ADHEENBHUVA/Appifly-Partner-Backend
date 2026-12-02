import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { startBackupScheduler } from './jobs/backupJob.js';
import { ensureBootstrapData } from './utils/bootstrap.js';
async function bootstrap() {
    await connectDatabase(env.MONGODB_URI);
    console.log('Connected to MongoDB');
    await ensureBootstrapData();
    const app = createApp();
    startBackupScheduler();
    app.listen(env.PORT, () => {
        console.log(`Partner Management System API running on http://localhost:${env.PORT}`);
    });
}
bootstrap().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
//# sourceMappingURL=server.js.map