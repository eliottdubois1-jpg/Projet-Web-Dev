import { Router } from 'express';
import {
  getLogin,
  postLogin,
  postDemoLogin,
  getRegister,
  postRegister,
  getForgotPassword,
  postForgotPassword,
  getResetPassword,
  postResetPassword,
  postLogout,
} from '../controllers/authController';

const router = Router();

router.get('/register', getRegister);
router.post('/register', postRegister);
router.get('/login', getLogin);
router.post('/login', postLogin);
router.post('/demo', postDemoLogin);
router.get('/forgot-password', getForgotPassword);
router.post('/forgot-password', postForgotPassword);
router.get('/reset-password/:token', getResetPassword);
router.post('/reset-password/:token', postResetPassword);
router.post('/logout', postLogout);

export default router;
