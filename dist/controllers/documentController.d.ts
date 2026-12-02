import { Request, Response } from 'express';
import multer from 'multer';
export declare const uploadMiddleware: multer.Multer;
export declare const listDocuments: (req: Request, res: Response, next: import("express").NextFunction) => void;
export declare const uploadDocument: (req: Request, res: Response, next: import("express").NextFunction) => void;
export declare const replaceDocumentFile: (req: Request, res: Response, next: import("express").NextFunction) => void;
export declare const getSignedDocumentLink: (req: Request, res: Response, next: import("express").NextFunction) => void;
export declare const serveSignedDocumentFile: (req: Request, res: Response, next: import("express").NextFunction) => void;
