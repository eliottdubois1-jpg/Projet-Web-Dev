import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { Request, Response, NextFunction } from 'express';

const UPLOAD_DIR = path.join(__dirname, '../../public/uploads/events');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 Mo par image
    files: 6,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Format d’image non supporté (JPG, PNG, WebP ou GIF uniquement).'));
    }
  },
});

export const uploadEventImages = (req: Request, res: Response, next: NextFunction): void => {
  upload.array('images', 6)(req, res, (err) => {
    if (err) {
      res.status(400).render('error', {
        title: 'Erreur upload image',
        message: err instanceof Error ? err.message : "Impossible d'envoyer les images.",
      });
      return;
    }
    next();
  });
};

export const deleteLocalEventImage = (imageUrl: string): void => {
  if (!imageUrl.startsWith('/uploads/events/')) return;
  const fileName = path.basename(imageUrl);
  const filePath = path.join(UPLOAD_DIR, fileName);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Erreur suppression image :', err);
    }
  });
};
