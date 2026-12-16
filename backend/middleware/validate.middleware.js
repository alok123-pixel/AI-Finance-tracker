import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

/**
 * Validates req.body, req.query, and/or req.params using Zod schemas.
 * Stores parsed results on req.validated and updates req.body when provided.
 */
export const validate = (schemas) => (req, _res, next) => {
  try {
    req.validated = req.validated || {};

    if (schemas.body) {
      const parsedBody = schemas.body.parse(req.body);
      req.body = parsedBody;
      req.validated.body = parsedBody;
    }

    if (schemas.query) {
      req.validated.query = schemas.query.parse(req.query);
    }

    if (schemas.params) {
      req.validated.params = schemas.params.parse(req.params);
    }

    next();
  } catch (err) {
    if (err instanceof ZodError) {
      const details = err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, details));
    }
    next(err);
  }
};
