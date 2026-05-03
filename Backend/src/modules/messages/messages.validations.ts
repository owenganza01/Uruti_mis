import { body, param, query, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/AppError.js';

/**
 * Middleware to handle validation errors
 */
export const handleValidationErrors = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const error = new AppError(
      errors.array()[0].msg,
      400
    );
    return next(error);
  }
  next();
};

/**
 * Validation rules for sending a message
 */
export const validateSendMessage = [
  body('recipientId')
    .isUUID()
    .withMessage('Recipient ID must be a valid UUID'),
  body('content')
    .trim()
    .notEmpty()
    .withMessage('Message content is required')
    .isLength({ min: 1, max: 5000 })
    .withMessage('Message must be between 1 and 5000 characters'),
  handleValidationErrors
];

/**
 * Validation rules for getting messages with a user
 */
export const validateGetMessages = [
  param('otherId')
    .isUUID()
    .withMessage('User ID must be a valid UUID'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset must be a non-negative integer')
    .toInt(),
  handleValidationErrors
];

/**
 * Validation rules for deleting a message
 */
export const validateDeleteMessage = [
  param('messageId')
    .isUUID()
    .withMessage('Message ID must be a valid UUID'),
  handleValidationErrors
];
