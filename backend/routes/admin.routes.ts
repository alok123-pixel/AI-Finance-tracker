import { Router } from 'express';
import {
  createSystemCategory,
  deleteSystemCategory,
  getLivePlatformActivity,
  getPlatformAnalytics,
  getSystemConfig,
  listAdminUsers,
  listAuditLogs,
  listEmailLogs,
  listSystemCategories,
  sendPlatformAnnouncement,
  updateAdminUserStatus,
  updateSystemCategory,
  updateSystemConfig,
} from '../controller/admin.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  adminIdParamSchema,
  createSystemCategorySchema,
  listAdminUsersSchema,
  listAuditLogsSchema,
  listEmailLogsSchema,
  sendAnnouncementSchema,
  updateSystemCategorySchema,
  updateSystemConfigSchema,
  updateUserStatusSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, requireRole('admin'));

// Users (US-06)
router.get('/users', validate(listAdminUsersSchema), listAdminUsers);
router.patch('/users/:id/status', validate(updateUserStatusSchema), updateAdminUserStatus);

// Platform-wide Categories
router.get('/categories', listSystemCategories);
router.post('/categories', validate(createSystemCategorySchema), createSystemCategory);
router.patch('/categories/:id', validate(updateSystemCategorySchema), updateSystemCategory);
router.delete('/categories/:id', validate(adminIdParamSchema), deleteSystemCategory);

// Aggregate Analytics & Live Activity (US-35)
router.get('/analytics', getPlatformAnalytics);
router.get('/live-activity', getLivePlatformActivity);

// Logs
router.get('/audit-logs', validate(listAuditLogsSchema), listAuditLogs);
router.get('/email-logs', validate(listEmailLogsSchema), listEmailLogs);

// System Configuration
router.get('/config', getSystemConfig);
router.patch('/config', validate(updateSystemConfigSchema), updateSystemConfig);

// Announcements (US-31)
router.post('/announcements', validate(sendAnnouncementSchema), sendPlatformAnnouncement);

export default router;
