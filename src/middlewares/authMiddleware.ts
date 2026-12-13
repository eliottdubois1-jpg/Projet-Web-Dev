import { Request, Response, NextFunction } from 'express';

export const attachUserToLocals = (req: Request, res: Response, next: NextFunction): void => {
  res.locals.currentUser = req.session.user || null;
  next();
};

export const isAuthenticated = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.session.user) {
    res.redirect('/auth/login?error=Veuillez vous connecter pour accéder à cette page.');
    return;
  }
  next();
};

export const isAdminOrResponsable = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.session.user) {
    res.redirect('/auth/login?error=Veuillez vous connecter.');
    return;
  }
  if (req.session.user.role !== 'admin' && req.session.user.role !== 'responsable') {
    res.status(403).render('error', {
      title: 'Accès refusé',
      message: "Vous n'avez pas les droits nécessaires pour accéder au back-office.",
    });
    return;
  }
  next();
};

export const isAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    res.status(403).render('error', {
      title: 'Accès réservé',
      message: 'Cette action est réservée aux administrateurs.',
    });
    return;
  }
  next();
};
