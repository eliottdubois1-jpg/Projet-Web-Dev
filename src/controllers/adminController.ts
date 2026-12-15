import { Request, Response } from 'express';
import { Association } from '../models/Association';
import { Event } from '../models/Event';
import { Registration } from '../models/Registration';
import { User } from '../models/User';
import {
  deleteLocalEventImage,
  deleteLocalAvatar,
  deleteLocalAssocLogo,
} from '../middlewares/uploadMiddleware';

// Tableau de bord Back-Office
export const getDashboard = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.session.user!;
    const isAdmin = user.role === 'admin';

    const assocFilter = isAdmin ? {} : { _id: user.association };
    const eventFilter = isAdmin ? {} : { association: user.association };

    const totalAssociations = await Association.countDocuments(assocFilter);
    const totalEvents = await Event.countDocuments(eventFilter);
    const totalUsers = isAdmin ? await User.countDocuments() : null;

    const events = await Event.find(eventFilter).select('_id');
    const eventIds = events.map((e) => e._id);
    const totalRegistrations = await Registration.countDocuments({
      evenement: { $in: eventIds },
      statut: 'confirmee',
    });

    res.render('admin/dashboard', {
      title: 'Back-Office — Tableau de bord',
      stats: { totalAssociations, totalEvents, totalRegistrations, totalUsers },
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: 'Erreur chargement back-office.' });
  }
};

// ================= ASSOCIATIONS =================
export const listAssociations = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  const filter = user.role === 'admin' ? {} : { _id: user.association };
  const associations = await Association.find(filter).sort({ nom: 1 });
  res.render('admin/associations', {
    title: 'Gestion des associations',
    associations,
    editingAssoc: null,
  });
};

const sanitizeLogoUrl = (raw?: string): string => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '';
};

export const createAssociation = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nom, description, contact, logo, statut } = req.body;
    const logoValue = req.file
      ? `/uploads/associations/${req.file.filename}`
      : sanitizeLogoUrl(logo);
    await Association.create({
      nom,
      description,
      contact,
      logo: logoValue,
      statut: statut || 'active',
    });
    res.redirect('/admin/associations');
  } catch (error) {
    console.error(error);
    res.redirect('/admin/associations');
  }
};

export const getEditAssociation = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  if (user.role === 'responsable' && user.association !== req.params.id) {
    res.status(403).render('error', { title: 'Accès refusé', message: 'Vous ne pouvez modifier que votre association.' });
    return;
  }

  const filter = user.role === 'admin' ? {} : { _id: user.association };
  const associations = await Association.find(filter).sort({ nom: 1 });
  const editingAssoc = await Association.findById(req.params.id);

  res.render('admin/associations', {
    title: 'Modifier une association',
    associations,
    editingAssoc,
  });
};

export const updateAssociation = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  if (user.role === 'responsable' && user.association !== req.params.id) {
    res.status(403).render('error', { title: 'Accès refusé', message: 'Action non autorisée.' });
    return;
  }

  const existing = await Association.findById(req.params.id);
  if (!existing) {
    res.redirect('/admin/associations');
    return;
  }

  const { nom, description, contact, logo, statut } = req.body;
  let logoValue = sanitizeLogoUrl(logo);
  if (req.file) {
    deleteLocalAssocLogo(existing.logo);
    logoValue = `/uploads/associations/${req.file.filename}`;
  } else if (logoValue !== existing.logo) {
    deleteLocalAssocLogo(existing.logo);
  }

  const updateData: Record<string, unknown> = { nom, description, contact, logo: logoValue };
  if (user.role === 'admin' && statut) {
    updateData.statut = statut;
  }

  await Association.findByIdAndUpdate(req.params.id, updateData);
  res.redirect('/admin/associations');
};

export const toggleAssociationStatus = async (req: Request, res: Response): Promise<void> => {
  const assoc = await Association.findById(req.params.id);
  if (assoc) {
    assoc.statut = assoc.statut === 'active' ? 'inactive' : 'active';
    await assoc.save();
  }
  res.redirect('/admin/associations');
};

// ================= ÉVÉNEMENTS =================
export const listEvents = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  const eventFilter = user.role === 'admin' ? {} : { association: user.association };
  const assocFilter = user.role === 'admin' ? {} : { _id: user.association };

  const events = await Event.find(eventFilter).populate('association').sort({ date: -1 });
  const associations = await Association.find(assocFilter).sort({ nom: 1 });

  res.render('admin/events', {
    title: 'Gestion des événements',
    events,
    associations,
    editingEvent: null,
  });
};

export const createEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.session.user!;
    const { titre, description, date, lieu, capacite, categorie, association, publie } = req.body;

    const assocId = user.role === 'admin' ? association : user.association;
    if (!assocId) {
      res.status(400).render('error', {
        title: 'Association manquante',
        message: "Votre compte responsable n'est rattaché à aucune association.",
      });
      return;
    }

    const files = (req.files as Express.Multer.File[] | undefined) || [];
    const uploadedImages = files.map((file) => `/uploads/events/${file.filename}`);

    await Event.create({
      titre,
      description,
      date: new Date(date),
      lieu,
      capacite: Number(capacite),
      categorie,
      association: assocId,
      creePar: user.id,
      publie: publie === 'on',
      images: uploadedImages,
    });

    res.redirect('/admin/evenements');
  } catch (error) {
    console.error(error);
    res.redirect('/admin/evenements');
  }
};

export const getEditEvent = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  const editingEvent = await Event.findById(req.params.id);

  if (!editingEvent) {
    res.redirect('/admin/evenements');
    return;
  }

  if (user.role === 'responsable' && editingEvent.association.toString() !== user.association) {
    res.status(403).render('error', { title: 'Accès refusé', message: 'Vous ne pouvez modifier que les événements de votre association.' });
    return;
  }

  const eventFilter = user.role === 'admin' ? {} : { association: user.association };
  const assocFilter = user.role === 'admin' ? {} : { _id: user.association };
  const events = await Event.find(eventFilter).populate('association').sort({ date: -1 });
  const associations = await Association.find(assocFilter).sort({ nom: 1 });

  res.render('admin/events', {
    title: 'Modifier un événement',
    events,
    associations,
    editingEvent,
  });
};

export const updateEvent = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  const event = await Event.findById(req.params.id);
  if (!event) {
    res.redirect('/admin/evenements');
    return;
  }

  if (user.role === 'responsable' && event.association.toString() !== user.association) {
    res.status(403).render('error', { title: 'Accès refusé', message: 'Action non autorisée.' });
    return;
  }

  const { titre, description, date, lieu, capacite, categorie, association, publie, removeImages } = req.body;
  const files = (req.files as Express.Multer.File[] | undefined) || [];
  const newImages = files.map((file) => `/uploads/events/${file.filename}`);

  const imagesToRemove = new Set(
    Array.isArray(removeImages) ? removeImages : removeImages ? [removeImages] : []
  );
  imagesToRemove.forEach((imgPath) => deleteLocalEventImage(imgPath));

  const remainingImages = (event.images || []).filter((img) => !imagesToRemove.has(img));

  event.titre = titre;
  event.description = description;
  event.date = new Date(date);
  event.lieu = lieu;
  event.capacite = Number(capacite);
  event.categorie = categorie;
  event.publie = publie === 'on';
  event.images = [...remainingImages, ...newImages];
  if (user.role === 'admin' && association) {
    event.association = association;
  }

  await event.save();
  res.redirect('/admin/evenements');
};

export const deleteEvent = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  const event = await Event.findById(req.params.id);
  if (!event) {
    res.redirect('/admin/evenements');
    return;
  }

  if (user.role === 'responsable' && event.association.toString() !== user.association) {
    res.status(403).render('error', { title: 'Accès refusé', message: 'Action non autorisée.' });
    return;
  }

  (event.images || []).forEach((imgPath) => deleteLocalEventImage(imgPath));
  await Registration.deleteMany({ evenement: event._id });
  await Event.findByIdAndDelete(event._id);
  res.redirect('/admin/evenements');
};

export const getEventRegistrations = async (req: Request, res: Response): Promise<void> => {
  const user = req.session.user!;
  const event = await Event.findById(req.params.id).populate('association');
  if (!event) {
    res.redirect('/admin/evenements');
    return;
  }

  if (user.role === 'responsable' && event.association._id.toString() !== user.association) {
    res.status(403).render('error', { title: 'Accès refusé', message: 'Vous ne pouvez voir que les inscrits de vos événements.' });
    return;
  }

  const registrations = await Registration.find({ evenement: event._id })
    .populate('utilisateur')
    .sort({ dateInscription: -1 });

  res.render('admin/registrations', {
    title: `Inscrits — ${event.titre}`,
    event,
    registrations,
  });
};

// ================= UTILISATEURS (ADMIN UNIQUEMENT) =================
const USER_SORT_OPTIONS: Record<string, Record<string, 1 | -1>> = {
  recent: { createdAt: -1 },
  ancien: { createdAt: 1 },
  nom_asc: { nom: 1, prenom: 1 },
  nom_desc: { nom: -1, prenom: -1 },
  email_asc: { email: 1 },
  role: { role: 1, nom: 1 },
};

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const listUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { q, role, statut, sort, message, error } = req.query;
    const filter: Record<string, unknown> = {};

    if (q && typeof q === 'string' && q.trim() !== '') {
      const safeRegex = { $regex: escapeRegex(q.trim()), $options: 'i' };
      filter.$or = [{ nom: safeRegex }, { prenom: safeRegex }, { email: safeRegex }];
    }

    if (role && typeof role === 'string' && ['etudiant', 'responsable', 'admin'].includes(role)) {
      filter.role = role;
    }

    if (statut === 'actif') {
      filter.actif = { $ne: false };
    } else if (statut === 'inactif') {
      filter.actif = false;
    }

    const sortKey = typeof sort === 'string' && sort in USER_SORT_OPTIONS ? sort : 'recent';

    const [users, associations] = await Promise.all([
      User.find(filter).populate('association').sort(USER_SORT_OPTIONS[sortKey]),
      Association.find().sort({ nom: 1 }),
    ]);

    const userIds = users.map((u) => u._id);
    const regCounts = await Registration.aggregate([
      { $match: { utilisateur: { $in: userIds }, statut: 'confirmee' } },
      { $group: { _id: '$utilisateur', count: { $sum: 1 } } },
    ]);

    const registrationCounts: Record<string, number> = {};
    for (const item of regCounts) {
      registrationCounts[item._id.toString()] = item.count;
    }

    res.render('admin/users', {
      title: 'Gestion des utilisateurs',
      users,
      associations,
      registrationCounts,
      filters: {
        q: typeof q === 'string' ? q : '',
        role: typeof role === 'string' ? role : '',
        statut: typeof statut === 'string' ? statut : '',
        sort: sortKey,
      },
      message: message || null,
      error: error || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { title: 'Erreur', message: 'Impossible de charger les utilisateurs.' });
  }
};

export const updateUserRole = async (req: Request, res: Response): Promise<void> => {
  try {
    const { prenom, nom, role, association } = req.body;
    const trimmedPrenom = String(prenom || '').trim();
    const trimmedNom = String(nom || '').trim();

    if (!trimmedPrenom || !trimmedNom) {
      res.redirect('/admin/utilisateurs?error=' + encodeURIComponent('Le prénom et le nom sont obligatoires.'));
      return;
    }

    if (role === 'responsable') {
      const assocId = String(association || '').trim();
      const assocExists = assocId ? await Association.exists({ _id: assocId }) : null;
      if (!assocId || !assocExists) {
        res.redirect(
          '/admin/utilisateurs?error=' +
            encodeURIComponent('Un responsable doit obligatoirement être rattaché à une association.')
        );
        return;
      }
    }

    await User.findByIdAndUpdate(
      req.params.id,
      {
        prenom: trimmedPrenom,
        nom: trimmedNom,
        role,
        association: role === 'responsable' ? association : null,
      },
      { runValidators: true }
    );
    res.redirect('/admin/utilisateurs?message=' + encodeURIComponent('Utilisateur mis à jour.'));
  } catch (err) {
    console.error(err);
    res.redirect('/admin/utilisateurs?error=' + encodeURIComponent('Impossible de mettre à jour cet utilisateur.'));
  }
};

export const toggleUserStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.session.user!.id === req.params.id) {
      res.redirect('/admin/utilisateurs?error=' + encodeURIComponent('Vous ne pouvez pas désactiver votre propre compte.'));
      return;
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      res.redirect('/admin/utilisateurs?error=Utilisateur introuvable.');
      return;
    }

    user.actif = user.actif === false;
    await user.save();

    if (!user.actif) {
      await Registration.updateMany(
        { utilisateur: user._id, statut: 'confirmee' },
        { statut: 'annulee' }
      );
    }

    const msg = user.actif
      ? 'Compte réactivé.'
      : 'Compte désactivé et désinscrit des événements.';
    res.redirect(`/admin/utilisateurs?message=${encodeURIComponent(msg)}`);
  } catch (err) {
    console.error(err);
    res.redirect('/admin/utilisateurs?error=Erreur lors du changement de statut.');
  }
};

export const getUserRegistrations = async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUser = await User.findById(req.params.id).populate('association');
    if (!targetUser) {
      res.redirect('/admin/utilisateurs?error=Utilisateur introuvable.');
      return;
    }

    const registrations = await Registration.find({ utilisateur: targetUser._id })
      .populate({
        path: 'evenement',
        populate: { path: 'association' },
      })
      .sort({ dateInscription: -1 });

    res.render('admin/userRegistrations', {
      title: `Inscriptions — ${targetUser.prenom} ${targetUser.nom}`,
      targetUser,
      registrations,
    });
  } catch (err) {
    console.error(err);
    res.redirect('/admin/utilisateurs?error=Impossible de charger les inscriptions de cet utilisateur.');
  }
};

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.session.user!.id === req.params.id) {
      res.redirect('/admin/utilisateurs?error=Vous ne pouvez pas supprimer votre propre compte.');
      return;
    }
    const user = await User.findById(req.params.id);
    if (user) {
      deleteLocalAvatar(user.photoProfil);
    }
    await Registration.deleteMany({ utilisateur: req.params.id });
    await User.findByIdAndDelete(req.params.id);
    res.redirect('/admin/utilisateurs?message=Utilisateur supprimé.');
  } catch (err) {
    console.error(err);
    res.redirect('/admin/utilisateurs?error=Erreur lors de la suppression.');
  }
};
