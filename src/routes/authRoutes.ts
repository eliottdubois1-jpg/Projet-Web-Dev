import { Router } from 'express';
import {
  getLogin,
  postLogin,
  postDemoLogin,
  getRegister,
  postRegister,
  postLogout,
} from '../controllers/authController';

const router = Router();

router.get('/register', getRegister);
router.post('/register', postRegister);
router.get('/login', getLogin);
router.post('/login', postLogin);
router.post('/demo', postDemoLogin);
router.post('/logout', postLogout);

export default router;
