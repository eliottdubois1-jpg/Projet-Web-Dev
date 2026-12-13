import { Router } from 'express';
import {
  getLogin,
  postLogin,
  getRegister,
  postRegister,
  postLogout,
} from '../controllers/authController';

const router = Router();

router.get('/register', getRegister);
router.post('/register', postRegister);
router.get('/login', getLogin);
router.post('/login', postLogin);
router.post('/logout', postLogout);

export default router;
