import { Router } from 'express';
import {
  createRecurringRule,
  deleteRecurringRule,
  listRecurringRules,
  runMyDueRecurringRules,
  updateRecurringRule,
} from '../controller/recurring.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createRecurringSchema,
  listRecurringSchema,
  recurringIdParamSchema,
  updateRecurringSchema,
} from '../validators/recurring.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listRecurringSchema), listRecurringRules);
router.post('/', validate(createRecurringSchema), createRecurringRule);
router.post('/run-due', runMyDueRecurringRules);
router.patch('/:id', validate(updateRecurringSchema), updateRecurringRule);
router.delete('/:id', validate(recurringIdParamSchema), deleteRecurringRule);

export default router;
