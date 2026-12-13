# Projet fil-rouge — Vie associative et événements

Application web complète développée en **TypeScript, Node.js, Express, MongoDB, Mongoose et EJS** selon une architecture **MVC**.

## Fonctionnalités principales

- **Front-end public (Étudiants)** :
  - Inscription, connexion, déconnexion et gestion de session.
  - Consultation des associations actives et des événements publiés.
  - Recherche et filtrage des événements (mot-clé, catégorie, association).
  - Consultation de la fiche détaillée d'un événement avec places restantes.
  - Inscription à un événement, annulation et consultation de « Mes inscriptions ».
- **Back-office (Administrateurs & Responsables associatifs)** :
  - Gestion des associations : création, modification, activation/désactivation.
  - Gestion des événements : création, modification, suppression, publication/dépublication.
  - Consultation de la liste des inscrits à chaque événement.
  - Gestion des utilisateurs et des droits (rôle et association rattachée).
  - Contrôle strict des permissions : un administrateur gère tout ; un responsable associatif ne gère que son association et ses propres événements.
- **Règles métier** :
  - Blocage des doubles inscriptions (contrôle métier + index unique MongoDB).
  - Vérification de la capacité maximale de l'événement avant inscription.
  - Hachage sécurisé des mots de passe (`bcryptjs`).

## Installation et lancement

1. Assurez-vous que **MongoDB** est démarré en local (ex. via MongoDB Compass sur `mongodb://localhost:27017/event`).
2. Ouvrez un terminal dans le dossier `projet-vie-associative` et installez les dépendances :
   ```cmd
   npm install
   ```
3. *(Optionnel mais recommandé)* Remplissez la base avec des données de démonstration :
   ```cmd
   npm run seed
   ```
4. Lancez le serveur de développement :
   ```cmd
   npm run dev
   ```
5. Ouvrez votre navigateur sur [http://localhost:3000](http://localhost:3000).

## Comptes de test (après `npm run seed`)

| Rôle | Email | Mot de passe |
| :--- | :--- | :--- |
| Administrateur | `admin@ecole.fr` | `admin123` |
| Responsable associatif (BDE) | `bde@ecole.fr` | `resp123` |
| Étudiant | `etudiant@ecole.fr` | `etud123` |

## Architecture du projet (MVC)

```text
projet-vie-associative/
├── public/css/          # Feuille de style CSS
├── src/
│   ├── config/          # Connexion MongoDB (db.ts)
│   ├── models/          # Modèles Mongoose (User, Association, Event, Registration)
│   ├── middlewares/     # Authentification et contrôle des rôles
│   ├── controllers/     # Logique métier (auth, public, admin)
│   ├── routes/          # Routes publiques, auth et back-office
│   ├── views/           # Vues EJS (front public et dossier admin/ séparé)
│   ├── types/           # Typage TypeScript des sessions Express
│   ├── seed.ts          # Script d'initialisation des données de test
│   └── app.ts           # Point d'entrée Express
├── .env                 # Variables d'environnement
├── package.json
└── tsconfig.json
```
