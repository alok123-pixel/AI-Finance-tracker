import { Router } from 'express';
import {
  deleteAIConversation,
  getAIConversationById,
  getBudgetSuggestions,
  getMonthlySummaryInsight,
  getMyAIUsage,
  getSpendingAnomalies,
  getSpendingHabitInsights,
  listAIConversations,
  postAIChat,
  suggestCategory,
} from '../controller/ai.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  aiChatSchema,
  budgetSuggestionsSchema,
  conversationIdParamSchema,
  periodInputSchema,
  suggestCategorySchema,
} from '../validators/ai.validator.js';

const router = Router();

router.use(authenticate);

router.get('/usage', getMyAIUsage);
router.get('/conversations', listAIConversations);
router.get(
  '/conversations/:id',
  validate(conversationIdParamSchema),
  getAIConversationById
);
router.delete(
  '/conversations/:id',
  validate(conversationIdParamSchema),
  deleteAIConversation
);

router.post(
  '/suggest-category',
  aiRateLimiter,
  validate(suggestCategorySchema),
  suggestCategory
);
router.post(
  '/monthly-summary',
  aiRateLimiter,
  validate(periodInputSchema),
  getMonthlySummaryInsight
);
router.post(
  '/budget-suggestions',
  aiRateLimiter,
  validate(budgetSuggestionsSchema),
  getBudgetSuggestions
);
router.post(
  '/anomalies',
  aiRateLimiter,
  validate(periodInputSchema),
  getSpendingAnomalies
);
router.post(
  '/insights',
  aiRateLimiter,
  validate(periodInputSchema),
  getSpendingHabitInsights
);
router.post('/chat', aiRateLimiter, validate(aiChatSchema), postAIChat);

export default router;
