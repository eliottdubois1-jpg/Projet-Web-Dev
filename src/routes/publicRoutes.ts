import { Router } from 'express';
import {
  getHome,
  getAssociations,
  getEvents,
  getEventDetail,
  registerToEvent,
  cancelRegistration,
  getMyRegistrations,
} from '../controllers/publicController';
import { isAuthenticated } from '../middlewares/authMiddleware';

const router = Router();

router.get('/', getHome);
router.get('/associations', getAssociations);
router.get('/evenements', getEvents);
router.get('/evenements/:id', getEventDetail);

router.post('/evenements/:id/inscrire', isAuthenticated, registerToEvent);
router.post('/evenements/:id/annuler', isAuthenticated, cancelRegistration);
router.get('/mes-inscriptions', isAuthenticated, getMyRegistrations);

export default router;
