import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
const skipInTest = () => env.NODE_ENV === 'test';
export const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipInTest,
    message: {
        success: false,
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests, please try again shortly.',
        },
    },
});
export const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: skipInTest,
    message: {
        success: false,
        error: {
            code: 'AUTH_RATE_LIMITED',
            message: 'Too many authentication attempts, please wait 15 minutes.',
        },
    },
});
//# sourceMappingURL=rateLimit.js.map