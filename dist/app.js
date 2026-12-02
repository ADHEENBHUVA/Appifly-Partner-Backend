import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import auditRoutes from './routes/auditRoutes.js';
import authRoutes from './routes/authRoutes.js';
import bankingRoutes from './routes/bankingRoutes.js';
import clientPaymentRoutes from './routes/clientPaymentRoutes.js';
import clientReportRoutes from './routes/clientReportRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import partnerRoutes from './routes/partnerRoutes.js';
import profitLossRoutes from './routes/profitLossRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import userRoutes from './routes/userRoutes.js';
export function createApp() {
    const app = express();
    app.set('trust proxy', 1);
    app.use(helmet());
    app.use(cors({
        origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
        credentials: true,
    }));
    app.use(compression());
    app.use(cookieParser());
    app.use(express.json({ limit: '2mb' }));
    app.use(express.urlencoded({ extended: true }));
    if (env.NODE_ENV !== 'test') {
        app.use(morgan('short'));
    }
    app.use('/api', apiRateLimiter);
    app.get('/api/health', (_req, res) => {
        res.json({
            success: true,
            service: 'partner-management-system',
            status: 'healthy',
            timestamp: new Date().toISOString(),
        });
    });
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/users', userRoutes);
    app.use('/api/v1/settings', settingsRoutes);
    app.use('/api/v1/partners', partnerRoutes);
    app.use('/api/v1/transactions', transactionRoutes);
    app.use('/api/v1/banking', bankingRoutes);
    app.use('/api/v1/dashboard', dashboardRoutes);
    app.use('/api/v1/profit-loss', profitLossRoutes);
    app.use('/api/v1/reports', reportRoutes);
    app.use('/api/v1/documents', documentRoutes);
    app.use('/api/v1/notifications', notificationRoutes);
    app.use('/api/v1/audit-logs', auditRoutes);
    app.use('/api/v1/clients', clientRoutes);
    app.use('/api/v1/projects', projectRoutes);
    app.use('/api/v1/invoices', invoiceRoutes);
    app.use('/api/v1/client-payments', clientPaymentRoutes);
    app.use('/api/v1/client-reports', clientReportRoutes);
    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map