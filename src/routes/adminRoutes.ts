import { Router } from 'express';
import {
  getDashboard,
  listAssociations,
  createAssociation,
  getEditAssociation,
  updateAssociation,
  toggleAssociationStatus,
  listEvents,
  createEvent,
  getEditEvent,
  updateEvent,
  deleteEvent,
  getEventRegistrations,
  listUsers,
  updateUserRole,
  toggleUserStatus,
  getUserRegistrations,
  deleteUser,
} from '../controllers/adminController';
import { isAdmin, isAdminOrResponsable } from '../middlewares/authMiddleware';
import { uploadEventImages, uploadAssociationLogo } from '../middlewares/uploadMiddleware';

const router = Router();

// Toutes les routes /admin nécessitent d'être admin ou responsable associatif
router.use(isAdminOrResponsable);

router.get('/', getDashboard);

// Associations
router.get('/associations', listAssociations);
router.post('/associations', isAdmin, uploadAssociationLogo, createAssociation);
router.get('/associations/:id/edit', getEditAssociation);
router.post('/associations/:id/edit', uploadAssociationLogo, updateAssociation);
router.post('/associations/:id/toggle', isAdmin, toggleAssociationStatus);

// Événements
router.get('/evenements', listEvents);
router.post('/evenements', uploadEventImages, createEvent);
router.get('/evenements/:id/edit', getEditEvent);
router.post('/evenements/:id/edit', uploadEventImages, updateEvent);
router.post('/evenements/:id/delete', deleteEvent);
router.get('/evenements/:id/inscrits', getEventRegistrations);

// Utilisateurs (Admin uniquement)
router.get('/utilisateurs', isAdmin, listUsers);
router.post('/utilisateurs/:id/role', isAdmin, updateUserRole);
router.post('/utilisateurs/:id/toggle', isAdmin, toggleUserStatus);
router.get('/utilisateurs/:id/inscriptions', isAdmin, getUserRegistrations);
router.post('/utilisateurs/:id/delete', isAdmin, deleteUser);

export default router;
