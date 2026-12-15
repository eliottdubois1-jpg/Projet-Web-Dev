import crypto from 'crypto';
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';

const hashResetToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

export const getRegister = (req: Request, res: Response): void => {
  res.render('auth/register', {
    title: 'Inscription',
    error: req.query.error || null,
  });
};

export const postRegister = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nom, prenom, email, motDePasse, confirmMotDePasse } = req.body;
    if (!nom || !prenom || !email || !motDePasse || !confirmMotDePasse) {
      res.render('auth/register', {
        title: 'Inscription',
        error: 'Tous les champs sont obligatoires.',
      });
      return;
    }

    if (String(motDePasse).length < 6) {
      res.render('auth/register', {
        title: 'Inscription',
        error: 'Le mot de passe doit contenir au moins 6 caractères.',
      });
      return;
    }

    if (motDePasse !== confirmMotDePasse) {
      res.render('auth/register', {
        title: 'Inscription',
        error: 'Les mots de passe ne correspondent pas.',
      });
      return;
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      res.render('auth/register', {
        title: 'Inscription',
        error: 'Un compte existe déjà avec cette adresse email.',
      });
      return;
    }

    const hashedPassword = await bcrypt.hash(motDePasse, 10);
    const user = await User.create({
      nom,
      prenom,
      email,
      motDePasse: hashedPassword,
      role: 'etudiant',
    });

    req.session.user = {
      id: user._id.toString(),
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      role: user.role,
      association: user.association ? user.association.toString() : null,
      photoProfil: user.photoProfil || '',
    };

    res.redirect('/evenements');
  } catch (error) {
    console.error(error);
    res.render('auth/register', {
      title: 'Inscription',
      error: "Une erreur est survenue lors de l'inscription.",
    });
  }
};

export const getLogin = (req: Request, res: Response): void => {
  res.render('auth/login', {
    title: 'Connexion',
    error: req.query.error || null,
    message: req.query.message || null,
  });
};

export const postLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, motDePasse } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase().trim() });

    if (!user) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Email ou mot de passe incorrect.',
        message: null,
      });
      return;
    }

    const isMatch = await bcrypt.compare(motDePasse || '', user.motDePasse);
    if (!isMatch) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Email ou mot de passe incorrect.',
        message: null,
      });
      return;
    }

    if (user.actif === false) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Votre compte a été désactivé. Contactez un administrateur.',
        message: null,
      });
      return;
    }

    req.session.user = {
      id: user._id.toString(),
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      role: user.role,
      association: user.association ? user.association.toString() : null,
      photoProfil: user.photoProfil || '',
    };

    if (user.role === 'admin' || user.role === 'responsable') {
      res.redirect('/admin');
    } else {
      res.redirect('/evenements');
    }
  } catch (error) {
    console.error(error);
    res.render('auth/login', {
      title: 'Connexion',
      error: 'Erreur lors de la connexion.',
      message: null,
    });
  }
};

export const getForgotPassword = (_req: Request, res: Response): void => {
  res.render('auth/forgotPassword', {
    title: 'Mot de passe oublié',
    error: null,
    message: null,
    resetLink: null,
  });
};

export const postForgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    if (!email) {
      res.render('auth/forgotPassword', {
        title: 'Mot de passe oublié',
        error: 'Veuillez saisir votre adresse email.',
        message: null,
        resetLink: null,
      });
      return;
    }

    const user = await User.findOne({ email });
    if (user && user.actif === false) {
      res.render('auth/forgotPassword', {
        title: 'Mot de passe oublié',
        error: 'Ce compte est désactivé. Contactez un administrateur.',
        message: null,
        resetLink: null,
      });
      return;
    }

    let resetLink: string | null = null;
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.resetPasswordToken = hashResetToken(rawToken);
      user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 heure
      await user.save();
      resetLink = `/auth/reset-password/${rawToken}`;
    }

    res.render('auth/forgotPassword', {
      title: 'Mot de passe oublié',
      error: null,
      message: 'Si un compte est associé à cet email, un lien de réinitialisation a été généré (valable 1 heure).',
      resetLink,
    });
  } catch (error) {
    console.error(error);
    res.render('auth/forgotPassword', {
      title: 'Mot de passe oublié',
      error: 'Une erreur est survenue.',
      message: null,
      resetLink: null,
    });
  }
};

export const getResetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const token = String(req.params.token || '');
    const user = await User.findOne({
      resetPasswordToken: hashResetToken(token),
      resetPasswordExpires: { $gt: new Date() },
      actif: { $ne: false },
    });

    if (!user) {
      res.render('auth/forgotPassword', {
        title: 'Mot de passe oublié',
        error: 'Ce lien de réinitialisation est invalide ou a expiré.',
        message: null,
        resetLink: null,
      });
      return;
    }

    res.render('auth/resetPassword', {
      title: 'Réinitialiser le mot de passe',
      token,
      error: null,
    });
  } catch (error) {
    console.error(error);
    res.redirect('/auth/forgot-password');
  }
};

export const postResetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const token = String(req.params.token || '');
    const { motDePasse, confirmMotDePasse } = req.body;

    const user = await User.findOne({
      resetPasswordToken: hashResetToken(token),
      resetPasswordExpires: { $gt: new Date() },
      actif: { $ne: false },
    });

    if (!user) {
      res.render('auth/forgotPassword', {
        title: 'Mot de passe oublié',
        error: 'Ce lien de réinitialisation est invalide ou a expiré.',
        message: null,
        resetLink: null,
      });
      return;
    }

    if (!motDePasse || String(motDePasse).length < 6) {
      res.render('auth/resetPassword', {
        title: 'Réinitialiser le mot de passe',
        token,
        error: 'Le mot de passe doit contenir au moins 6 caractères.',
      });
      return;
    }

    if (motDePasse !== confirmMotDePasse) {
      res.render('auth/resetPassword', {
        title: 'Réinitialiser le mot de passe',
        token,
        error: 'Les mots de passe ne correspondent pas.',
      });
      return;
    }

    user.motDePasse = await bcrypt.hash(motDePasse, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    res.redirect('/auth/login?message=' + encodeURIComponent('Votre mot de passe a été réinitialisé avec succès.'));
  } catch (error) {
    console.error(error);
    res.redirect('/auth/forgot-password');
  }
};

export const postDemoLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { role } = req.body;
    if (!['etudiant', 'responsable', 'admin'].includes(role)) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Rôle de démonstration invalide.',
        message: null,
      });
      return;
    }

    const user = await User.findOne({ role, actif: { $ne: false } }).sort({ createdAt: 1 });
    if (!user) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Aucun compte actif disponible pour ce rôle.',
        message: null,
      });
      return;
    }

    req.session.user = {
      id: user._id.toString(),
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      role: user.role,
      association: user.association ? user.association.toString() : null,
      photoProfil: user.photoProfil || '',
    };

    if (user.role === 'admin' || user.role === 'responsable') {
      res.redirect('/admin');
    } else {
      res.redirect('/evenements');
    }
  } catch (error) {
    console.error(error);
    res.render('auth/login', {
      title: 'Connexion',
      error: 'Erreur lors de la connexion démo.',
      message: null,
    });
  }
};

export const postLogout = (req: Request, res: Response): void => {
  req.session.destroy(() => {
    res.redirect('/');
  });
};
