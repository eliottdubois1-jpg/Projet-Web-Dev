import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { Request, Response, NextFunction } from 'express';

const UPLOAD_DIR = path.join(__dirname, '../../public/uploads/events');
const AVATAR_UPLOAD_DIR = path.join(__dirname, '../../public/uploads/avatars');
const ASSOC_UPLOAD_DIR = path.join(__dirname, '../../public/uploads/associations');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(AVATAR_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(ASSOC_UPLOAD_DIR, { recursive: true });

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

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, AVATAR_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const uniqueName = `avatar-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3 Mo max
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Format de photo non supporté (JPG, PNG, WebP ou GIF uniquement).'));
    }
  },
});

export const uploadAvatarImage = (req: Request, res: Response, next: NextFunction): void => {
  avatarUpload.single('photoProfil')(req, res, (err) => {
    if (err) {
      const msg = err instanceof Error ? err.message : "Impossible d'envoyer la photo de profil.";
      res.redirect(`/profil?error=${encodeURIComponent(msg)}`);
      return;
    }
    next();
  });
};

export const deleteLocalAvatar = (avatarUrl?: string | null): void => {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) return;
  const fileName = path.basename(avatarUrl);
  const filePath = path.join(AVATAR_UPLOAD_DIR, fileName);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Erreur suppression avatar :', err);
    }
  });
};

const assocLogoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, ASSOC_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const uniqueName = `assoc-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const assocLogoUpload = multer({
  storage: assocLogoStorage,
  limits: {
    fileSize: 3 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Format de logo non supporté (JPG, PNG, WebP ou GIF uniquement).'));
    }
  },
});

export const uploadAssociationLogo = (req: Request, res: Response, next: NextFunction): void => {
  assocLogoUpload.single('logoFile')(req, res, (err) => {
    if (err) {
      res.status(400).render('error', {
        title: 'Erreur upload logo',
        message: err instanceof Error ? err.message : "Impossible d'envoyer le logo.",
      });
      return;
    }
    next();
  });
};

export const deleteLocalAssocLogo = (logoUrl?: string | null): void => {
  if (!logoUrl || !logoUrl.startsWith('/uploads/associations/')) return;
  const fileName = path.basename(logoUrl);
  const filePath = path.join(ASSOC_UPLOAD_DIR, fileName);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Erreur suppression logo association :', err);
    }
  });
};
