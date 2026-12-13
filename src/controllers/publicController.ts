import { Request, Response } from 'express';
import { Association } from '../models/Association';
import { Event } from '../models/Event';
import { Registration } from '../models/Registration';

export const getHome = async (req: Request, res: Response): Promise<void> => {
  try {
    const associations = await Association.find({ statut: 'active' }).limit(4).sort({ nom: 1 });
    const upcomingEvents = await Event.find({ publie: true, date: { $gte: new Date() } })
      .populate('association')
      .sort({ date: 1 })
      .limit(6);

    res.render('public/home', {
      title: 'Accueil — Vie Associative',
      associations,
      upcomingEvents,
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
    const filter: Record<string, unknown> = { publie: true };

    if (q && typeof q === 'string' && q.trim() !== '') {
      filter.$or = [
        { titre: { $regex: q.trim(), $options: 'i' } },
        { description: { $regex: q.trim(), $options: 'i' } },
        { lieu: { $regex: q.trim(), $options: 'i' } },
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
    const categories = await Event.distinct('categorie', { publie: true });

    res.render('public/events', {
      title: 'Événements',
      events,
      associations,
      categories,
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
    if (!event || !event.publie) {
      res.status(404).render('error', { title: 'Introuvable', message: 'Événement introuvable.' });
      return;
    }

    const confirmedCount = await Registration.countDocuments({
      evenement: event._id,
      statut: 'confirmee',
    });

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
    if (!event || !event.publie) {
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
