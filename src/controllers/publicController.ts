import { Request, Response } from 'express';
import { Association } from '../models/Association';
import { Event } from '../models/Event';
import { Registration } from '../models/Registration';
import { User } from '../models/User';
import { deleteLocalAvatar } from '../middlewares/uploadMiddleware';

const getHiddenEventCriteria = async () => {
  const [inactiveAssocs, disabledUsers] = await Promise.all([
    Association.find({ statut: 'inactive' }).select('_id').lean(),
    User.find({ actif: false }).select('_id role association').lean(),
  ]);

  const disabledUserIds = disabledUsers.map((u) => u._id);
  const disabledRespAssocIds = disabledUsers
    .filter((u) => u.role === 'responsable' && u.association)
    .map((u) => u.association!);

  const hiddenAssocIdStrings = new Set<string>([
    ...inactiveAssocs.map((a) => a._id.toString()),
    ...disabledRespAssocIds.map((id) => id.toString()),
  ]);

  return {
    disabledUserIds,
    disabledUserIdStrings: new Set(disabledUserIds.map((id) => id.toString())),
    hiddenAssocIds: Array.from(hiddenAssocIdStrings),
    hiddenAssocIdSet: hiddenAssocIdStrings,
  };
};

export const getHome = async (req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const { disabledUserIds, hiddenAssocIds } = await getHiddenEventCriteria();

    const associations = await Association.find({
      statut: 'active',
      _id: { $nin: hiddenAssocIds },
    })
      .limit(4)
      .sort({ nom: 1 });

    const upcomingEvents = await Event.find({
      publie: true,
      date: { $gte: now },
      association: { $nin: hiddenAssocIds },
      creePar: { $nin: disabledUserIds },
    })
      .populate('association')
      .sort({ date: 1 })
      .limit(6);

    let registeredEventIds: string[] = [];
    if (req.session.user && upcomingEvents.length > 0) {
      const regs = await Registration.find({
        utilisateur: req.session.user.id,
        evenement: { $in: upcomingEvents.map((e) => e._id) },
        statut: 'confirmee',
      }).select('evenement');
      registeredEventIds = regs.map((r) => r.evenement.toString());
    }

    res.render('public/home', {
      title: 'Accueil — Vie Associative',
      associations,
      upcomingEvents,
      registeredEventIds,
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: 'Impossible de charger la page.' });
  }
};

export const getAssociations = async (_req: Request, res: Response): Promise<void> => {
  try {
    const associations = await Association.find({ statut: 'active' }).sort({ nom: 1 });
    res.render('public/associations', {
      title: 'Associations',
      associations,
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: 'Erreur lors du chargement des associations.' });
  }
};

export const getEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const { q, categorie, association } = req.query;
    const now = new Date();
    const { disabledUserIds, hiddenAssocIds, hiddenAssocIdSet } = await getHiddenEventCriteria();

    const baseVisibleFilter: Record<string, unknown> = {
      publie: true,
      date: { $gte: now },
      association: { $nin: hiddenAssocIds },
      creePar: { $nin: disabledUserIds },
    };

    const filter: Record<string, unknown> = { ...baseVisibleFilter };

    if (q && typeof q === 'string' && q.trim() !== '') {
      const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { titre: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
        { lieu: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (categorie && typeof categorie === 'string' && categorie.trim() !== '') {
      filter.categorie = categorie.trim();
    }
    if (association && typeof association === 'string' && association.trim() !== '') {
      const assocId = association.trim();
      if (hiddenAssocIdSet.has(assocId)) {
        filter._id = { $in: [] };
      } else {
        filter.association = assocId;
      }
    }

    const [events, associations, categories] = await Promise.all([
      Event.find(filter).populate('association').sort({ date: 1 }),
      Association.find({ statut: 'active', _id: { $nin: hiddenAssocIds } }).sort({ nom: 1 }),
      Event.distinct('categorie', baseVisibleFilter),
    ]);

    let registeredEventIds: string[] = [];
    if (req.session.user && events.length > 0) {
      const regs = await Registration.find({
        utilisateur: req.session.user.id,
        evenement: { $in: events.map((e) => e._id) },
        statut: 'confirmee',
      }).select('evenement');
      registeredEventIds = regs.map((r) => r.evenement.toString());
    }

    res.render('public/events', {
      title: 'Événements',
      events,
      associations,
      categories,
      registeredEventIds,
      filters: {
        q: q || '',
        categorie: categorie || '',
        association: association || '',
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: 'Erreur lors du chargement des événements.' });
  }
};

export const getEventDetail = async (req: Request, res: Response): Promise<void> => {
  try {
    const [event, { disabledUserIdStrings, hiddenAssocIdSet }] = await Promise.all([
      Event.findById(req.params.id).populate('association'),
      getHiddenEventCriteria(),
    ]);

    const assocId = event?.association
      ? ((event.association as unknown as { _id?: { toString(): string } })._id?.toString() ||
        event.association.toString())
      : '';
    const isCreatorDisabled = Boolean(event?.creePar && disabledUserIdStrings.has(event.creePar.toString()));

    if (!event || !event.publie || event.date < new Date() || hiddenAssocIdSet.has(assocId) || isCreatorDisabled) {
      res.status(404).render('error', { title: 'Introuvable', message: 'Événement introuvable ou indisponible.' });
      return;
    }

    const confirmedRegistrations = await Registration.find({
      evenement: event._id,
      statut: 'confirmee',
    }).populate('utilisateur', 'prenom nom photoProfil actif');

    type PopulatedParticipant = {
      _id: { toString(): string };
      prenom: string;
      nom: string;
      photoProfil?: string;
      actif?: boolean;
    };

    const activeParticipants = confirmedRegistrations
      .map((reg) => reg.utilisateur as unknown as PopulatedParticipant | null)
      .filter((u): u is PopulatedParticipant => Boolean(u && u.actif !== false));

    const confirmedCount = activeParticipants.length;
    const currentUserId = req.session.user?.id;
    const otherParticipants = activeParticipants.filter(
      (u) => !currentUserId || u._id.toString() !== currentUserId
    );

    let userRegistration = null;
    if (req.session.user) {
      userRegistration = await Registration.findOne({
        utilisateur: req.session.user.id,
        evenement: event._id,
      });
    }

    res.render('public/eventDetail', {
      title: event.titre,
      event,
      confirmedCount,
      remainingSeats: Math.max(0, event.capacite - confirmedCount),
      userRegistration,
      otherParticipants,
      message: req.query.message || null,
      error: req.query.error || null,
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: "Impossible d'afficher cet événement." });
  }
};

export const registerToEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.session.user!.id;
    const eventId = req.params.id;

    const [event, { disabledUserIdStrings, hiddenAssocIdSet }] = await Promise.all([
      Event.findById(eventId),
      getHiddenEventCriteria(),
    ]);

    if (
      !event ||
      !event.publie ||
      event.date < new Date() ||
      hiddenAssocIdSet.has(event.association.toString()) ||
      (event.creePar && disabledUserIdStrings.has(event.creePar.toString()))
    ) {
      res.redirect('/evenements');
      return;
    }

    // Règle métier 1 : empêcher une double inscription
    const existing = await Registration.findOne({ utilisateur: userId, evenement: eventId });
    if (existing && existing.statut === 'confirmee') {
      res.redirect(`/evenements/${eventId}?error=Vous êtes déjà inscrit à cet événement.`);
      return;
    }

    // Règle métier 2 : respecter la capacité maximale
    const confirmedCount = await Registration.countDocuments({
      evenement: eventId,
      statut: 'confirmee',
    });
    if (confirmedCount >= event.capacite) {
      res.redirect(`/evenements/${eventId}?error=Cet événement est complet.`);
      return;
    }

    if (existing && existing.statut === 'annulee') {
      existing.statut = 'confirmee';
      existing.dateInscription = new Date();
      await existing.save();
    } else {
      await Registration.create({
        utilisateur: userId,
        evenement: eventId,
        statut: 'confirmee',
      });
    }

    res.redirect(`/evenements/${eventId}?message=Inscription confirmée !`);
  } catch (error) {
    console.error(error);
    res.redirect(`/evenements/${req.params.id}?error=Erreur lors de l'inscription.`);
  }
};

export const cancelRegistration = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.session.user!.id;
    const eventId = req.params.id;

    await Registration.findOneAndUpdate(
      { utilisateur: userId, evenement: eventId },
      { statut: 'annulee' }
    );

    const safeRedirect =
      req.body.redirect === '/mes-inscriptions'
        ? '/mes-inscriptions'
        : `/evenements/${eventId}?message=Inscription annulée.`;
    res.redirect(safeRedirect);
  } catch (error) {
    console.error(error);
    res.redirect('/mes-inscriptions');
  }
};

export const getMyRegistrations = async (req: Request, res: Response): Promise<void> => {
  try {
    const [rawRegistrations, { disabledUserIdStrings, hiddenAssocIdSet }] = await Promise.all([
      Registration.find({ utilisateur: req.session.user!.id })
        .populate({
          path: 'evenement',
          populate: { path: 'association' },
        })
        .sort({ dateInscription: -1 }),
      getHiddenEventCriteria(),
    ]);

    const registrations = rawRegistrations.filter((reg) => {
      const ev = reg.evenement as unknown as {
        association?: { _id?: { toString(): string } } | { toString(): string } | null;
        creePar?: { toString(): string } | null;
      } | null;
      if (!ev) return false;
      const assocId = ev.association
        ? ((ev.association as { _id?: { toString(): string } })._id?.toString() ||
          ev.association.toString())
        : '';
      if (hiddenAssocIdSet.has(assocId)) return false;
      if (ev.creePar && disabledUserIdStrings.has(ev.creePar.toString())) return false;
      return true;
    });

    res.render('public/myRegistrations', {
      title: 'Mes inscriptions',
      registrations,
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: 'Impossible de charger vos inscriptions.' });
  }
};

// ================= PROFIL UTILISATEUR =================
export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.session.user!.id);
    if (!user) {
      res.redirect('/auth/login');
      return;
    }

    res.render('public/profile', {
      title: 'Mon profil',
      user,
      message: req.query.message || null,
      error: req.query.error || null,
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: 'Impossible de charger votre profil.' });
  }
};

export const updateProfilePhoto = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.redirect('/profil?error=' + encodeURIComponent('Veuillez sélectionner une image.'));
      return;
    }

    const user = await User.findById(req.session.user!.id);
    if (!user) {
      res.redirect('/auth/login');
      return;
    }

    deleteLocalAvatar(user.photoProfil);
    user.photoProfil = `/uploads/avatars/${req.file.filename}`;
    await user.save();
    req.session.user!.photoProfil = user.photoProfil;

    res.redirect('/profil?message=' + encodeURIComponent('Photo de profil mise à jour.'));
  } catch (error) {
    console.error(error);
    res.redirect('/profil?error=' + encodeURIComponent('Erreur lors de la mise à jour de la photo.'));
  }
};

export const deleteProfilePhoto = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.session.user!.id);
    if (user && user.photoProfil) {
      deleteLocalAvatar(user.photoProfil);
      user.photoProfil = '';
      await user.save();
      req.session.user!.photoProfil = '';
    }

    res.redirect('/profil?message=' + encodeURIComponent('Photo de profil supprimée.'));
  } catch (error) {
    console.error(error);
    res.redirect('/profil?error=' + encodeURIComponent('Erreur lors de la suppression de la photo.'));
  }
};

export const deleteOwnAccount = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.session.user!.id;
    const user = await User.findById(userId);
    if (user) {
      deleteLocalAvatar(user.photoProfil);
    }

    await Registration.deleteMany({ utilisateur: userId });
    await User.findByIdAndDelete(userId);

    req.session.destroy(() => {
      res.redirect('/auth/login?message=' + encodeURIComponent('Votre compte a bien été supprimé.'));
    });
  } catch (error) {
    console.error(error);
    res.redirect('/profil?error=' + encodeURIComponent('Impossible de supprimer votre compte.'));
  }
};
