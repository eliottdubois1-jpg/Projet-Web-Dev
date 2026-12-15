import { Router } from 'express';
import {
  getHome,
  getAssociations,
  getEvents,
  getEventDetail,
  registerToEvent,
  cancelRegistration,
  getMyRegistrations,
  getProfile,
  updateProfilePhoto,
  deleteProfilePhoto,
  deleteOwnAccount,
} from '../controllers/publicController';
import { isAuthenticated } from '../middlewares/authMiddleware';
import { uploadAvatarImage } from '../middlewares/uploadMiddleware';

const router = Router();

router.get('/', getHome);
router.get('/associations', getAssociations);
router.get('/evenements', getEvents);
router.get('/evenements/:id', getEventDetail);

router.post('/evenements/:id/inscrire', isAuthenticated, registerToEvent);
router.post('/evenements/:id/annuler', isAuthenticated, cancelRegistration);
router.get('/mes-inscriptions', isAuthenticated, getMyRegistrations);

router.get('/profil', isAuthenticated, getProfile);
router.post('/profil/photo', isAuthenticated, uploadAvatarImage, updateProfilePhoto);
router.post('/profil/photo/supprimer', isAuthenticated, deleteProfilePhoto);
router.post('/profil/supprimer', isAuthenticated, deleteOwnAccount);

export default router;
