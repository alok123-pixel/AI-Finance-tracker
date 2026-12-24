import { Router } from 'express';
import {
  changeMyPassword,
  getAnnouncements,
  getMyProfile,
  removeMyAvatar,
  updateMyProfile,
  uploadMyAvatar,
} from '../controller/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { avatarUpload } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  updateProfileSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

router.get('/me', getMyProfile);
router.patch('/me', validate(updateProfileSchema), updateMyProfile);
router.post('/me/avatar', avatarUpload.single('avatar'), uploadMyAvatar);
router.delete('/me/avatar', removeMyAvatar);
router.patch('/me/password', validate(changePasswordSchema), changeMyPassword);
router.get('/announcements', getAnnouncements);

export default router;
