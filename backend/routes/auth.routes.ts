import { Router } from 'express';
import {
  adminLogin,
  forgotPassword,
  login,
  logout,
  refreshSession,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
  verifyEmailByQuery,
} from '../controller/auth.controller.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailQuerySchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post('/verify-email', authRateLimiter, validate(verifyEmailSchema), verifyEmail);
router.get('/verify-email', validate(verifyEmailQuerySchema), verifyEmailByQuery);
router.post(
  '/resend-verification',
  authRateLimiter,
  validate(resendVerificationSchema),
  resendVerification
);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post('/admin/login', authRateLimiter, validate(loginSchema), adminLogin);
router.post('/refresh', validate(refreshTokenSchema), refreshSession);
router.post('/logout', validate(refreshTokenSchema), logout);
router.post('/forgot-password', authRateLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authRateLimiter, validate(resetPasswordSchema), resetPassword);

export default router;
