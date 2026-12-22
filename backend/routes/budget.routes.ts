import { Router } from 'express';
import {
  createBudget,
  deleteBudget,
  listBudgetAlerts,
  listBudgets,
  updateBudget,
} from '../controller/budget.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  budgetIdParamSchema,
  createBudgetSchema,
  listBudgetAlertsSchema,
  listBudgetsSchema,
  updateBudgetSchema,
} from '../validators/budget.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listBudgetsSchema), listBudgets);
router.get('/alerts', validate(listBudgetAlertsSchema), listBudgetAlerts);
router.post('/', validate(createBudgetSchema), createBudget);
router.patch('/:id', validate(updateBudgetSchema), updateBudget);
router.delete('/:id', validate(budgetIdParamSchema), deleteBudget);

export default router;
