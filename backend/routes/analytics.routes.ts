import { Router } from 'express';
import {
  getDistribution,
  getOverview,
  getTrends,
  sendMyMonthlySummary,
} from '../controller/analytics.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  distributionQuerySchema,
  overviewQuerySchema,
  sendMonthlySummarySchema,
  trendsQuerySchema,
} from '../validators/analytics.validator.js';

const router = Router();

router.use(authenticate);

router.get('/overview', validate(overviewQuerySchema), getOverview);
router.get('/distribution', validate(distributionQuerySchema), getDistribution);
router.get('/trends', validate(trendsQuerySchema), getTrends);
router.post(
  '/send-monthly-summary',
  validate(sendMonthlySummarySchema),
  sendMyMonthlySummary
);

export default router;
