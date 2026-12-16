import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

/**
 * Validate `req.body` against a Zod schema and attach the parsed payload to `req.validated`.
 */
export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, details));
    }

    req.validated = result.data;
    return next();
  };
}

/**
 * Validate a MongoDB ObjectId string and throw a consistent 400 error if invalid.
 */
export function assertValidObjectId(id, label = 'Resource ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`${label} is not a valid identifier`, 400);
  }
}
