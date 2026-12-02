import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
export function notFoundHandler(req, _res, next) {
    next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}
export function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                details: err.details,
            },
        });
        return;
    }
    if (err instanceof mongoose.Error.ValidationError) {
        res.status(400).json({
            success: false,
            error: {
                code: 'MONGOOSE_VALIDATION_ERROR',
                message: err.message,
            },
        });
        return;
    }
    if (typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 11000) {
        const dupErr = err;
        const fields = dupErr.keyPattern ? Object.keys(dupErr.keyPattern).join(', ') : 'field';
        res.status(409).json({
            success: false,
            error: {
                code: 'DUPLICATE_KEY',
                message: `Duplicate entry detected for ${fields}`,
            },
        });
        return;
    }
    const message = err instanceof Error ? err.message : 'Internal server error';
    if (env.NODE_ENV !== 'test') {
        console.error('Unhandled error:', err);
    }
    res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: env.NODE_ENV === 'production' ? 'An unexpected error occurred' : message,
        },
    });
}
//# sourceMappingURL=errorHandler.js.map