import { Request, Response } from 'express';
import { Association } from '../models/Association';
import { Event } from '../models/Event';
import { Registration } from '../models/Registration';

export const getHome = async (req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const associations = await Association.find({ statut: 'active' }).limit(4).sort({ nom: 1 });
    const upcomingEvents = await Event.find({ publie: true, date: { $gte: now } })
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

export const getAssociations = async (req: Request, res: Response): Promise<void> => {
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
    const filter: Record<string, unknown> = { publie: true, date: { $gte: now } };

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
      filter.association = association.trim();
    }

    const events = await Event.find(filter).populate('association').sort({ date: 1 });
    const associations = await Association.find({ statut: 'active' }).sort({ nom: 1 });
    const categories = await Event.distinct('categorie', { publie: true, date: { $gte: now } });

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
    const event = await Event.findById(req.params.id).populate('association');
    if (!event || !event.publie || event.date < new Date()) {
      res.status(404).render('error', { title: 'Introuvable', message: 'Événement introuvable ou terminé.' });
      return;
    }

    const confirmedRegistrations = await Registration.find({
      evenement: event._id,
      statut: 'confirmee',
    }).populate('utilisateur', 'prenom nom');

    const confirmedCount = confirmedRegistrations.length;
    const currentUserId = req.session.user?.id;

    const otherParticipants = confirmedRegistrations
      .map((reg) => reg.utilisateur as unknown as { _id: { toString(): string }; prenom: string; nom: string } | null)
      .filter((u): u is { _id: { toString(): string }; prenom: string; nom: string } =>
        Boolean(u && (!currentUserId || u._id.toString() !== currentUserId))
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

    const event = await Event.findById(eventId);
    if (!event || !event.publie || event.date < new Date()) {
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

    const redirectUrl = req.body.redirect || `/evenements/${eventId}?message=Inscription annulée.`;
    res.redirect(redirectUrl);
  } catch (error) {
    console.error(error);
    res.redirect('/mes-inscriptions');
  }
};

export const getMyRegistrations = async (req: Request, res: Response): Promise<void> => {
  try {
    const registrations = await Registration.find({ utilisateur: req.session.user!.id })
      .populate({
        path: 'evenement',
        populate: { path: 'association' },
      })
      .sort({ dateInscription: -1 });

    res.render('public/myRegistrations', {
      title: 'Mes inscriptions',
      registrations,
    });
  } catch (error) {
    console.error(error);
    res.status(500).render('error', { title: 'Erreur', message: 'Impossible de charger vos inscriptions.' });
  }
};
