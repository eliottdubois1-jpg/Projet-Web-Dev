import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';

export const getRegister = (req: Request, res: Response): void => {
  res.render('auth/register', {
    title: 'Inscription',
    error: req.query.error || null,
  });
};

export const postRegister = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nom, prenom, email, motDePasse } = req.body;
    if (!nom || !prenom || !email || !motDePasse) {
      res.render('auth/register', {
        title: 'Inscription',
        error: 'Tous les champs sont obligatoires.',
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
      });
      return;
    }

    const isMatch = await bcrypt.compare(motDePasse || '', user.motDePasse);
    if (!isMatch) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Email ou mot de passe incorrect.',
      });
      return;
    }

    if (user.actif === false) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Votre compte a été désactivé. Contactez un administrateur.',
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
    });
  }
};

export const postDemoLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { role } = req.body;
    if (!['etudiant', 'responsable', 'admin'].includes(role)) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Rôle de démonstration invalide.',
      });
      return;
    }

    const user = await User.findOne({ role, actif: { $ne: false } }).sort({ createdAt: 1 });
    if (!user) {
      res.render('auth/login', {
        title: 'Connexion',
        error: 'Aucun compte actif disponible pour ce rôle.',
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
    });
  }
};

export const postLogout = (req: Request, res: Response): void => {
  req.session.destroy(() => {
    res.redirect('/');
  });
};
