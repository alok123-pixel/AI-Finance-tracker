import { Router } from 'express';
import {
  changeMyPassword,
  getMyProfile,
  updateMyProfile,
} from '../controller/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  updateProfileSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

router.get('/me', getMyProfile);
router.patch('/me', validate(updateProfileSchema), updateMyProfile);
router.patch('/me/password', validate(changePasswordSchema), changeMyPassword);

export default router;
