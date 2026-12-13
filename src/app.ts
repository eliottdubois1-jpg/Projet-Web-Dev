import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import session from 'express-session';
import { connectDB } from './config/db';
import { attachUserToLocals } from './middlewares/authMiddleware';
import publicRoutes from './routes/publicRoutes';
import authRoutes from './routes/authRoutes';
import adminRoutes from './routes/adminRoutes';

dotenv.config();
connectDB();

const app = express();

// Configuration du moteur de vues EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middlewares globaux
app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'secret_dev_2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24 }, // 24 heures
  })
);

app.use(attachUserToLocals);

// Séparation claire : front public, authentification, back-office
app.use('/', publicRoutes);
app.use('/auth', authRoutes);
app.use('/admin', adminRoutes);

// Page 404
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page introuvable',
    message: "La page demandée n'existe pas.",
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
});
