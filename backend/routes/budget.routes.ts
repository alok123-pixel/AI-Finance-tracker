import { Router } from 'express';
import {
  createBudget,
  deleteBudget,
  listBudgets,
  updateBudget,
} from '../controller/budget.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  budgetIdParamSchema,
  createBudgetSchema,
  listBudgetsSchema,
  updateBudgetSchema,
} from '../validators/budget.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listBudgetsSchema), listBudgets);
router.post('/', validate(createBudgetSchema), createBudget);
router.patch('/:id', validate(updateBudgetSchema), updateBudget);
router.delete('/:id', validate(budgetIdParamSchema), deleteBudget);

export default router;
