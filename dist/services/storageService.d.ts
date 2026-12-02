export declare function storeFileBuffer(buffer: Buffer, originalName: string, mimeType: string): Promise<{
    storageProvider: 'local' | 's3' | 'cloudinary';
    storageKey: string;
}>;
export declare function createSignedDownloadToken(documentId: string, expiresInSeconds?: number): string;
export declare function verifySignedDownloadToken(documentId: string, token: string): boolean;
export declare function getSignedExternalUrl(storageProvider: 'local' | 's3' | 'cloudinary', storageKey: string): Promise<string | null>;
export declare function getLocalFilePath(storageKey: string): string;
