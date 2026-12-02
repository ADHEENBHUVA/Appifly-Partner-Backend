import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
function ensureLocalDir() {
    if (!fs.existsSync(LOCAL_UPLOAD_DIR)) {
        fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
    }
}
function getS3Client() {
    if (env.STORAGE_PROVIDER !== 's3' ||
        !env.AWS_ACCESS_KEY_ID ||
        !env.AWS_SECRET_ACCESS_KEY ||
        !env.AWS_S3_BUCKET) {
        return null;
    }
    return new S3Client({
        region: env.AWS_REGION || 'ap-south-1',
        credentials: {
            accessKeyId: env.AWS_ACCESS_KEY_ID,
            secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
        },
    });
}
function configureCloudinary() {
    if (env.STORAGE_PROVIDER !== 'cloudinary' ||
        !env.CLOUDINARY_CLOUD_NAME ||
        !env.CLOUDINARY_API_KEY ||
        !env.CLOUDINARY_API_SECRET) {
        return false;
    }
    cloudinary.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
        secure: true,
    });
    return true;
}
export async function storeFileBuffer(buffer, originalName, mimeType) {
    const safeExt = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const key = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
    const s3 = getS3Client();
    if (s3 && env.AWS_S3_BUCKET) {
        await s3.send(new PutObjectCommand({
            Bucket: env.AWS_S3_BUCKET,
            Key: `documents/${key}`,
            Body: buffer,
            ContentType: mimeType,
        }));
        return { storageProvider: 's3', storageKey: `documents/${key}` };
    }
    if (configureCloudinary()) {
        const result = await new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream({ resource_type: 'auto', folder: 'partner_management', type: 'authenticated' }, (err, res) => {
                if (err || !res)
                    return reject(err || new Error('Cloudinary upload failed'));
                resolve({ public_id: res.public_id });
            });
            stream.end(buffer);
        });
        return { storageProvider: 'cloudinary', storageKey: result.public_id };
    }
    ensureLocalDir();
    const dest = path.join(LOCAL_UPLOAD_DIR, key);
    await fs.promises.writeFile(dest, buffer);
    return { storageProvider: 'local', storageKey: key };
}
export function createSignedDownloadToken(documentId, expiresInSeconds = 300) {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = `${documentId}:${exp}`;
    const sig = crypto
        .createHmac('sha256', env.FILE_SIGNING_SECRET)
        .update(payload)
        .digest('hex');
    return `${exp}.${sig}`;
}
export function verifySignedDownloadToken(documentId, token) {
    const parts = token.split('.');
    if (parts.length !== 2)
        return false;
    const [expStr, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000))
        return false;
    const expected = crypto
        .createHmac('sha256', env.FILE_SIGNING_SECRET)
        .update(`${documentId}:${expStr}`)
        .digest('hex');
    try {
        return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    }
    catch {
        return false;
    }
}
export async function getSignedExternalUrl(storageProvider, storageKey) {
    if (storageProvider === 's3') {
        const s3 = getS3Client();
        if (!s3 || !env.AWS_S3_BUCKET)
            return null;
        return getSignedUrl(s3, new GetObjectCommand({ Bucket: env.AWS_S3_BUCKET, Key: storageKey }), { expiresIn: 300 });
    }
    if (storageProvider === 'cloudinary' && configureCloudinary()) {
        return cloudinary.url(storageKey, {
            type: 'authenticated',
            sign_url: true,
            expires_at: Math.floor(Date.now() / 1000) + 300,
        });
    }
    return null;
}
export function getLocalFilePath(storageKey) {
    const safeKey = path.basename(storageKey);
    const full = path.join(LOCAL_UPLOAD_DIR, safeKey);
    if (!fs.existsSync(full)) {
        throw new AppError('Document file not found in storage', 404, 'FILE_NOT_FOUND');
    }
    return full;
}
//# sourceMappingURL=storageService.js.map