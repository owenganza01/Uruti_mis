// Backend/src/modules/documents/documents.routes.ts
// Complete routes file with version history endpoints

import express from 'express';
import { 
  uploadDocument, 
  getDocumentsByPerson, 
  getDocumentVersionHistory,
  downloadDocument,
  deleteDocument,
  upload,
  // New methods for version history
  getDetailedVersionHistory,
  compareVersions,
  restoreVersion,
  getVersionStatistics,
  getDocumentChangelog
} from './documents.controller.js';
import { protect } from '../../middlewares/auth.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

// Upload document (multipart/form-data)
router.post('/', upload.single('file'), uploadDocument);

// Get all documents for a person
router.get('/person/:personId', getDocumentsByPerson);

// Get basic document version history (from Feature 1.5)
router.get('/history/:personId/:documentType', getDocumentVersionHistory);

// ========== NEW FEATURE 1.6 ENDPOINTS ==========

// Get detailed version history with uploader info
router.get('/versions/:personId/:documentType', getDetailedVersionHistory);

// Compare two document versions
router.get('/compare/:documentId1/:documentId2', compareVersions);

// Restore a previous version
router.post('/restore/:documentId', restoreVersion);

// Get version statistics for a person
router.get('/stats/:personId', getVersionStatistics);

// Get document changelog (audit trail)
router.get('/changelog/:personId', getDocumentChangelog);

// ================================================

// Download document
router.get('/download/:documentId', downloadDocument);

// Delete document
router.delete('/:documentId', deleteDocument);

export default router;