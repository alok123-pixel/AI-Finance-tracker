import path from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const ALLOWED_CSV_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
]);

export const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.csv' || ALLOWED_CSV_MIME_TYPES.has(file.mimetype)) {
      return cb(null, true);
    }
    cb(new AppError('Only .csv files are allowed', 400));
  },
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype) &&
      ALLOWED_IMAGE_EXTENSIONS.has(ext)
    ) {
      return cb(null, true);
    }
    cb(new AppError('Only JPG, PNG, or WebP images (max 2MB) are allowed', 400));
  },
});
