import { Router } from 'express';
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  listTransactions,
  updateTransaction,
} from '../controller/transaction.controller.js';
import {
  exportTransactionsCsv,
  exportTransactionsPdf,
  importTransactionsCsv,
} from '../controller/transactionImportExport.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { csvUpload } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createTransactionSchema,
  listTransactionsSchema,
  transactionIdParamSchema,
  updateTransactionSchema,
} from '../validators/transaction.validator.js';

const router = Router();

router.use(authenticate);

// Import & Export routes must precede /:id
router.post('/import/csv', csvUpload.single('file'), importTransactionsCsv);
router.get('/export/csv', validate(listTransactionsSchema), exportTransactionsCsv);
router.get('/export/pdf', validate(listTransactionsSchema), exportTransactionsPdf);

router.get('/', validate(listTransactionsSchema), listTransactions);
router.post('/', validate(createTransactionSchema), createTransaction);
router.get('/:id', validate(transactionIdParamSchema), getTransactionById);
router.patch('/:id', validate(updateTransactionSchema), updateTransaction);
router.delete('/:id', validate(transactionIdParamSchema), deleteTransaction);

export default router;
