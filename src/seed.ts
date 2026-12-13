import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB } from './config/db';
import { Association } from './models/Association';
import { User } from './models/User';
import { Event } from './models/Event';
import { Registration } from './models/Registration';

dotenv.config();

const seed = async () => {
  try {
    await connectDB();

    await Registration.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});
    await Association.deleteMany({});

    const bde = await Association.create({
      nom: 'BDE Campus',
      description: 'Le Bureau des Étudiants organise les soirées, intégrations et moments conviviaux de l’école.',
      contact: 'bde@ecole.fr',
      logo: '',
      statut: 'active',
    });

    const bds = await Association.create({
      nom: 'BDS Sport',
      description: 'Tournois inter-promos, sorties ski, futsal et activités sportives toute l’année.',
      contact: 'bds@ecole.fr',
      logo: '',
      statut: 'active',
    });

    const techClub = await Association.create({
      nom: 'Club Robotique & Dev',
      description: 'Hackathons, ateliers TypeScript/IA et projets électroniques ouverts à tous les niveaux.',
      contact: 'tech@ecole.fr',
      logo: '',
      statut: 'active',
    });

    const adminPassword = await bcrypt.hash('admin123', 10);
    const respPassword = await bcrypt.hash('resp123', 10);
    const etudPassword = await bcrypt.hash('etud123', 10);

    await User.create({
      nom: 'Admin',
      prenom: 'Super',
      email: 'admin@ecole.fr',
      motDePasse: adminPassword,
      role: 'admin',
    });

    await User.create({
      nom: 'Martin',
      prenom: 'Léa',
      email: 'bde@ecole.fr',
      motDePasse: respPassword,
      role: 'responsable',
      association: bde._id,
    });

    const etudiant = await User.create({
      nom: 'Dupont',
      prenom: 'Eliot',
      email: 'etudiant@ecole.fr',
      motDePasse: etudPassword,
      role: 'etudiant',
    });

    const event1 = await Event.create({
      titre: 'Soirée de rentrée BDE',
      description: 'Venez rencontrer les promos autour d’un buffet, DJ set et animations.',
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      lieu: 'Grande Salle Polyvalente',
      capacite: 120,
      categorie: 'Soirée',
      association: bde._id,
      publie: true,
    });

    await Event.create({
      titre: 'Tournoi de Futsal Inter-Promos',
      description: 'Formez vos équipes de 5 joueurs et affrontez les autres classes.',
      date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      lieu: 'Gymnase Universitaire',
      capacite: 40,
      categorie: 'Sport',
      association: bds._id,
      publie: true,
    });

    await Event.create({
      titre: 'Hackathon Web 24h',
      description: 'Créez une application innovante en équipe en 24 heures chrono. Pizzas offertes !',
      date: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
      lieu: 'Labo Informatique B204',
      capacite: 30,
      categorie: 'Tech',
      association: techClub._id,
      publie: true,
    });

    await Registration.create({
      utilisateur: etudiant._id,
      evenement: event1._id,
      statut: 'confirmee',
    });

    console.log('Base de données initialisée avec succès !');
    console.log('Comptes créés :');
    console.log(' - Admin : admin@ecole.fr / admin123');
    console.log(' - Responsable BDE : bde@ecole.fr / resp123');
    console.log(' - Étudiant : etudiant@ecole.fr / etud123');
    process.exit(0);
  } catch (error) {
    console.error('Erreur lors du seed :', error);
    process.exit(1);
  }
};

seed();
