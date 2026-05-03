/**
 * Cloud-Compatible Multer Configuration
 * 
 * Uses memory storage (no disk I/O) and integrates with cloud storage service
 * for document uploads to S3 or Azure Blob Storage.
 */

import multer from 'multer';
import { systemConfig } from '../config/config.service.js';
import { logger } from '../../utils/logger.js';

// Use memory storage - files will be buffered in memory
// Then uploaded to cloud storage via the documents controller
export const storage = multer.memoryStorage();

// Get document configuration
const config = systemConfig.get().documents;

export const documentUpload = multer({
  storage: storage,
  limits: {
    fileSize: config.maxFileSizeMB * 1024 * 1024  // Convert MB to bytes
  },
  fileFilter: (req, file, cb) => {
    // Validate MIME type
    if (config.allowedMimeTypes.includes(file.mimetype)) {
      logger.debug({ fileName: file.originalname, mimeType: file.mimetype }, 'File validation passed');
      cb(null, true);
    } else {
      logger.warn(
        { fileName: file.originalname, mimeType: file.mimetype, allowed: config.allowedMimeTypes },
        'File validation failed - invalid MIME type'
      );
      cb(new Error(`Invalid file type: ${file.mimetype}. Allowed: ${config.allowedMimeTypes.join(', ')}`));
    }
  }
});

/**
 * CSV Bulk Import Upload Configuration
 * Separate configuration for bulk person imports via CSV
 */
export const csvUpload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024  // 5MB for CSV files
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  }
});
