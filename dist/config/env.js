import dotenv from 'dotenv';
import { z } from 'zod';
dotenv.config();
const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/partner_management_system'),
    JWT_ACCESS_SECRET: z.string().min(16).default('dev_pms_access_secret_key_9f8e7d6c5b4a3210'),
    JWT_REFRESH_SECRET: z.string().min(16).default('dev_pms_refresh_secret_key_0123456789abcdef'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('15d'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    FILE_SIGNING_SECRET: z.string().min(16).default('dev_pms_file_signing_secret_key_12345678'),
    STORAGE_PROVIDER: z.enum(['local', 's3', 'cloudinary']).default('local'),
    AWS_REGION: z.string().optional(),
    AWS_ACCESS_KEY_ID: z.string().optional(),
    AWS_SECRET_ACCESS_KEY: z.string().optional(),
    AWS_S3_BUCKET: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().default('noreply@partnerledger.local'),
    BACKUP_DIR: z.string().default('./backups'),
    BACKUP_CRON: z.string().default('0 2 * * *'),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
}
export const env = parsed.data;
//# sourceMappingURL=env.js.map