import { Request, Response, NextFunction } from 'express';
import { User } from '../models/User';

export const attachUserToLocals = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  res.locals.currentPath = req.path;
  if (!req.session.user) {
    res.locals.currentUser = null;
    next();
    return;
  }

  try {
    const dbUser = await User.findById(req.session.user.id)
      .select('actif role association nom prenom email photoProfil')
      .lean();
    if (!dbUser || dbUser.actif === false) {
      delete req.session.user;
      res.locals.currentUser = null;
      next();
      return;
    }

    req.session.user.role = dbUser.role;
    req.session.user.association = dbUser.association ? dbUser.association.toString() : null;
    req.session.user.nom = dbUser.nom;
    req.session.user.prenom = dbUser.prenom;
    req.session.user.email = dbUser.email;
    req.session.user.photoProfil = dbUser.photoProfil || '';
    res.locals.currentUser = req.session.user;
  } catch (error) {
    console.error(error);
    res.locals.currentUser = req.session.user;
  }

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
