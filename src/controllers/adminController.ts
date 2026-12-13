import { Request, Response } from 'express';
import { Association } from '../models/Association';
import { Event } from '../models/Event';
import { Registration } from '../models/Registration';
import { User } from '../models/User';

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

export const createAssociation = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nom, description, contact, logo, statut } = req.body;
    await Association.create({ nom, description, contact, logo: logo || '', statut: statut || 'active' });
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

  const { nom, description, contact, logo, statut } = req.body;
  const updateData: Record<string, unknown> = { nom, description, contact, logo: logo || '' };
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

    await Event.create({
      titre,
      description,
      date: new Date(date),
      lieu,
      capacite: Number(capacite),
      categorie,
      association: assocId,
      publie: publie === 'on',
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

  const { titre, description, date, lieu, capacite, categorie, association, publie } = req.body;
  event.titre = titre;
  event.description = description;
  event.date = new Date(date);
  event.lieu = lieu;
  event.capacite = Number(capacite);
  event.categorie = categorie;
  event.publie = publie === 'on';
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
export const listUsers = async (req: Request, res: Response): Promise<void> => {
  const users = await User.find().populate('association').sort({ createdAt: -1 });
  const associations = await Association.find().sort({ nom: 1 });
  res.render('admin/users', {
    title: 'Gestion des utilisateurs',
    users,
    associations,
  });
};

export const updateUserRole = async (req: Request, res: Response): Promise<void> => {
  const { role, association } = req.body;
  await User.findByIdAndUpdate(req.params.id, {
    role,
    association: role === 'responsable' && association ? association : null,
  });
  res.redirect('/admin/utilisateurs');
};

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  if (req.session.user!.id === req.params.id) {
    res.redirect('/admin/utilisateurs');
    return;
  }
  await Registration.deleteMany({ utilisateur: req.params.id });
  await User.findByIdAndDelete(req.params.id);
  res.redirect('/admin/utilisateurs');
};
