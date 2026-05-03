// Backend/src/modules/documents/documents.controller.ts
import { Request, Response, NextFunction } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { documentUpload } from '../../services/storage/multer.config.js';
import { getCloudStorageService } from '../../services/storage/cloud-storage.service.js';

// Cloud-compatible multer configuration (memory-based, no disk I/O)
export const upload = documentUpload;

/**
 * Feature 1.5: Upload Document (CV)
 * POST /api/v1/documents
 * 
 * Multipart form data with fields:
 * - file: The file to upload
 * - personId: UUID of the person
 * - documentType: Type of document (CV, Certificate, etc.)
 * - consentGiven: Boolean consent flag
 * 
 * Implementation: Cloud storage (S3/Azure) via CloudStorageService
 */
export const uploadDocument = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      return next(new AppError('No file uploaded', 400));
    }

    const { personId, documentType, consentGiven } = req.body;
    const uploadedBy = (req as any).user?.id || (req as any).user?.personId;

    // Validate required fields
    if (!personId || !documentType) {
      return next(new AppError('Person ID and document type are required', 400));
    }

    // Validate document type
    const validTypes = ['CV', 'Certificate', 'ID', 'Contract', 'Other'];
    if (!validTypes.includes(documentType)) {
      return next(new AppError('Invalid document type', 400));
    }

    // Check if person exists
    const personCheck = await pool.query('SELECT id FROM persons WHERE id = $1', [personId]);
    if (personCheck.rows.length === 0) {
      return next(new AppError('Person not found', 404));
    }

    // Get next version number for this person and document type
    const versionResult = await pool.query(
      'SELECT COALESCE(MAX(version), 0) as max_version FROM documents WHERE person_id = $1 AND document_type = $2',
      [personId, documentType]
    );
    const nextVersion = versionResult.rows[0].max_version + 1;

    // Upload to cloud storage (S3 or Azure)
    const cloudStorage = getCloudStorageService();
    const uploadResult = await cloudStorage.uploadDocument(
      req.file.buffer,  // In-memory file buffer from multer
      req.file.originalname,
      req.file.mimetype,
      personId,
      documentType
    );

    // Save document metadata to database with cloud storage path
    const result = await pool.query(
      `INSERT INTO documents 
       (person_id, document_type, file_name, file_path, file_size, mime_type, version, consent_given, consent_date, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING 
         id,
         person_id as "personId",
         document_type as "documentType",
         file_name as "fileName",
         file_path as "filePath",
         file_size as "fileSize",
         mime_type as "mimeType",
         version,
         consent_given as "consentGiven",
         consent_date as "consentDate",
         uploaded_at as "uploadedAt",
         uploaded_by as "uploadedBy"`,
      [
        personId,
        documentType,
        req.file.originalname,
        uploadResult.storagePath,  // Cloud storage path (s3:// or blob://)
        uploadResult.size,
        req.file.mimetype,
        nextVersion,
        consentGiven === 'true' || consentGiven === true,
        consentGiven === 'true' || consentGiven === true ? new Date() : null,
        uploadedBy
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Document uploaded successfully to cloud storage',
      data: {
        ...result.rows[0],
        downloadUrl: uploadResult.fileUrl  // Pre-signed URL for download
      }
    });
  } catch (error: any) {
    next(error);
  }
};

/**
 * Get all documents for a person
 * GET /api/v1/documents/person/:personId
 */
export const getDocumentsByPerson = async (req: Request, res: Response, next: NextFunction) => {
  const { personId } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
         id,
         person_id as "personId",
         document_type as "documentType",
         file_name as "fileName",
         file_size as "fileSize",
         mime_type as "mimeType",
         version,
         consent_given as "consentGiven",
         consent_date as "consentDate",
         uploaded_at as "uploadedAt",
         uploaded_by as "uploadedBy"
       FROM documents
       WHERE person_id = $1
       ORDER BY document_type, version DESC`,
      [personId]
    );

    res.status(200).json({
      success: true,
      count: result.rowCount,
      data: result.rows
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid person ID format', 400));
    }
    next(error);
  }
};

/**
 * Get version history for a specific document type
 * GET /api/v1/documents/history/:personId/:documentType
 */
export const getDocumentVersionHistory = async (req: Request, res: Response, next: NextFunction) => {
  const { personId, documentType } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
         id,
         version,
         file_name as "fileName",
         file_size as "fileSize",
         mime_type as "mimeType",
         consent_given as "consentGiven",
         uploaded_at as "uploadedAt"
       FROM documents
       WHERE person_id = $1 AND document_type = $2
       ORDER BY version DESC`,
      [personId, documentType]
    );

    res.status(200).json({
      success: true,
      data: {
        personId,
        documentType,
        totalVersions: result.rowCount,
        versions: result.rows
      }
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid person ID format', 400));
    }
    next(error);
  }
};

/**
 * Download a document
 * GET /api/v1/documents/download/:documentId
 * 
 * Returns a pre-signed URL for cloud storage (S3/Azure) download
 * The client makes a second request directly to the cloud provider
 * Pre-signed URLs are valid for 24 hours
 */
export const downloadDocument = async (req: Request, res: Response, next: NextFunction) => {
  const { documentId } = req.params;

  try {
    const result = await pool.query(
      'SELECT id, file_path, file_name, mime_type FROM documents WHERE id = $1',
      [documentId]
    );

    if (result.rows.length === 0) {
      return next(new AppError('Document not found', 404));
    }

    const document = result.rows[0];

    // Check if file is in cloud storage (s3:// or blob://)
    if (!document.file_path.startsWith('s3://') && !document.file_path.startsWith('blob://')) {
      // Legacy local file support - might occur during migration period
      return next(new AppError('Document storage format not supported', 400));
    }

    // Generate pre-signed URL from cloud storage
    const cloudStorage = getCloudStorageService();
    const downloadUrl = await cloudStorage.getDocumentUrl(document.file_path);

    res.status(200).json({
      success: true,
      message: 'Download URL generated successfully',
      data: {
        id: document.id,
        fileName: document.file_name,
        mimeType: document.mime_type,
        downloadUrl: downloadUrl,  // Valid for 24 hours
        expiresIn: '24 hours'
      }
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid document ID format', 400));
    }
    next(error);
  }
};

/**
 * Delete a document
 * DELETE /api/v1/documents/:documentId
 * 
 * Removes document metadata from database and file from cloud storage
 */
export const deleteDocument = async (req: Request, res: Response, next: NextFunction) => {
  const { documentId } = req.params;

  try {
    // Get document info
    const docResult = await pool.query(
      'SELECT id, file_path FROM documents WHERE id = $1',
      [documentId]
    );

    if (docResult.rows.length === 0) {
      return next(new AppError('Document not found', 404));
    }

    const filePath = docResult.rows[0].file_path;

    // Delete from cloud storage if it's a cloud path (s3:// or blob://)
    if (filePath.startsWith('s3://') || filePath.startsWith('blob://')) {
      try {
        const cloudStorage = getCloudStorageService();
        await cloudStorage.deleteDocument(filePath);
      } catch (storageError: any) {
        // Log cloud deletion error but continue with DB deletion
        // This ensures orphaned records don't prevent DB cleanup
        console.error('Error deleting file from cloud storage:', storageError);
      }
    }

    // Delete from database
    await pool.query('DELETE FROM documents WHERE id = $1', [documentId]);

    res.status(200).json({
      success: true,
      message: 'Document deleted successfully from cloud storage'
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid document ID format', 400));
    }
    next(error);
  }
};

/**
 * Get detailed version history for a specific document type
 * GET /api/v1/documents/versions/:personId/:documentType
 */
export const getDetailedVersionHistory = async (req: Request, res: Response, next: NextFunction) => {
  const { personId, documentType } = req.params;

  try {
    // Get all versions with uploader details
    const versionsResult = await pool.query(
      `SELECT 
         d.id,
         d.version,
         d.file_name as "fileName",
         d.file_size as "fileSize",
         d.file_path as "filePath",
         d.mime_type as "mimeType",
         d.consent_given as "consentGiven",
         d.consent_date as "consentDate",
         d.uploaded_at as "uploadedAt",
         d.uploaded_by as "uploadedBy",
         p.first_name || ' ' || p.last_name as "uploaderName",
         p.email as "uploaderEmail"
       FROM documents d
       LEFT JOIN persons p ON d.uploaded_by = p.id
       WHERE d.person_id = $1 AND d.document_type = $2
       ORDER BY d.version DESC`,
      [personId, documentType]
    );

    if (versionsResult.rows.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          personId,
          documentType,
          totalVersions: 0,
          versions: []
        }
      });
    }

    // Get person details
    const personResult = await pool.query(
      `SELECT first_name || ' ' || last_name as name, email 
       FROM persons 
       WHERE id = $1`,
      [personId]
    );

    const personName = personResult.rows[0]?.name || 'Unknown';

    res.status(200).json({
      success: true,
      data: {
        personId,
        personName,
        documentType,
        totalVersions: versionsResult.rows.length,
        currentVersion: versionsResult.rows[0],
        versions: versionsResult.rows
      }
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid person ID format', 400));
    }
    next(error);
  }
};

/**
 * Compare two document versions
 * GET /api/v1/documents/compare/:documentId1/:documentId2
 */
export const compareVersions = async (req: Request, res: Response, next: NextFunction) => {
  const { documentId1, documentId2 } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
         d.id,
         d.version,
         d.file_name as "fileName",
         d.file_size as "fileSize",
         d.mime_type as "mimeType",
         d.uploaded_at as "uploadedAt",
         d.uploaded_by as "uploadedBy",
         p.first_name || ' ' || p.last_name as "uploaderName"
       FROM documents d
       LEFT JOIN persons p ON d.uploaded_by = p.id
       WHERE d.id IN ($1, $2)
       ORDER BY d.version`,
      [documentId1, documentId2]
    );

    if (result.rows.length !== 2) {
      return next(new AppError('One or both documents not found', 404));
    }

    const [older, newer] = result.rows;

    res.status(200).json({
      success: true,
      data: {
        older,
        newer,
        differences: {
          sizeChange: newer.fileSize - older.fileSize,
          sizeChangePercent: ((newer.fileSize - older.fileSize) / older.fileSize * 100).toFixed(2),
          nameChanged: older.fileName !== newer.fileName,
          timeElapsed: new Date(newer.uploadedAt).getTime() - new Date(older.uploadedAt).getTime(),
          uploaderChanged: older.uploadedBy !== newer.uploadedBy
        }
      }
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid document ID format', 400));
    }
    next(error);
  }
};

/**
 * Restore a previous version (creates a new version with old file)
 * POST /api/v1/documents/restore/:documentId
 */
export const restoreVersion = async (req: Request, res: Response, next: NextFunction) => {
  const { documentId } = req.params;
  const uploadedBy = (req as any).user.personId;

  try {
    // Get the document to restore
    const docResult = await pool.query(
      `SELECT 
         person_id, 
         document_type, 
         file_name, 
         file_path, 
         file_size, 
         mime_type,
         consent_given,
         consent_date
       FROM documents 
       WHERE id = $1`,
      [documentId]
    );

    if (docResult.rows.length === 0) {
      return next(new AppError('Document not found', 404));
    }

    const oldDoc = docResult.rows[0];

    // Get next version number
    const versionResult = await pool.query(
      'SELECT COALESCE(MAX(version), 0) as max_version FROM documents WHERE person_id = $1 AND document_type = $2',
      [oldDoc.person_id, oldDoc.document_type]
    );
    const nextVersion = versionResult.rows[0].max_version + 1;

    // Copy file to new location (in production, you'd actually copy the file)
    // For now, we'll reference the same file path with a note
    const newFileName = `[RESTORED-v${nextVersion}] ${oldDoc.file_name}`;

    // Create new version
    const result = await pool.query(
      `INSERT INTO documents 
       (person_id, document_type, file_name, file_path, file_size, mime_type, version, consent_given, consent_date, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING 
         id,
         person_id as "personId",
         document_type as "documentType",
         file_name as "fileName",
         file_path as "filePath",
         file_size as "fileSize",
         mime_type as "mimeType",
         version,
         consent_given as "consentGiven",
         consent_date as "consentDate",
         uploaded_at as "uploadedAt",
         uploaded_by as "uploadedBy"`,
      [
        oldDoc.person_id,
        oldDoc.document_type,
        newFileName,
        oldDoc.file_path, // In production, copy file first
        oldDoc.file_size,
        oldDoc.mime_type,
        nextVersion,
        oldDoc.consent_given,
        oldDoc.consent_date,
        uploadedBy
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Document version restored successfully',
      data: result.rows[0]
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid document ID format', 400));
    }
    next(error);
  }
};

/**
 * Get version statistics for a person
 * GET /api/v1/documents/stats/:personId
 */
export const getVersionStatistics = async (req: Request, res: Response, next: NextFunction) => {
  const { personId } = req.params;

  try {
    // Get total documents and versions
    const statsResult = await pool.query(
      `SELECT 
         document_type as "documentType",
         COUNT(*) as "totalVersions",
         MAX(version) as "currentVersion",
         MIN(uploaded_at) as "firstUploaded",
         MAX(uploaded_at) as "lastUploaded",
         SUM(file_size) as "totalSize"
       FROM documents
       WHERE person_id = $1
       GROUP BY document_type
       ORDER BY document_type`,
      [personId]
    );

    // Get most active uploaders
    const uploadersResult = await pool.query(
      `SELECT 
         p.first_name || ' ' || p.last_name as "uploaderName",
         COUNT(*) as "uploadCount"
       FROM documents d
       LEFT JOIN persons p ON d.uploaded_by = p.id
       WHERE d.person_id = $1
       GROUP BY p.first_name, p.last_name
       ORDER BY "uploadCount" DESC
       LIMIT 5`,
      [personId]
    );

    res.status(200).json({
      success: true,
      data: {
        personId,
        documentTypes: statsResult.rows,
        topUploaders: uploadersResult.rows,
        summary: {
          totalDocuments: statsResult.rows.reduce((sum, row) => sum + parseInt(row.totalVersions), 0),
          totalSize: statsResult.rows.reduce((sum, row) => sum + parseInt(row.totalSize || 0), 0)
        }
      }
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid person ID format', 400));
    }
    next(error);
  }
};

/**
 * Get document changelog (audit trail)
 * GET /api/v1/documents/changelog/:personId
 */
export const getDocumentChangelog = async (req: Request, res: Response, next: NextFunction) => {
  const { personId } = req.params;
  const { limit = '50', offset = '0' } = req.query;

  try {
    const result = await pool.query(
      `SELECT 
         d.id,
         d.document_type as "documentType",
         d.file_name as "fileName",
         d.version,
         d.uploaded_at as "uploadedAt",
         p.first_name || ' ' || p.last_name as "uploaderName",
         'UPLOAD' as action
       FROM documents d
       LEFT JOIN persons p ON d.uploaded_by = p.id
       WHERE d.person_id = $1
       ORDER BY d.uploaded_at DESC
       LIMIT $2 OFFSET $3`,
      [personId, limit, offset]
    );

    const countResult = await pool.query(
      'SELECT COUNT(*) as total FROM documents WHERE person_id = $1',
      [personId]
    );

    res.status(200).json({
      success: true,
      data: {
        changelog: result.rows,
        pagination: {
          total: parseInt(countResult.rows[0].total),
          limit: parseInt(limit as string),
          offset: parseInt(offset as string)
        }
      }
    });
  } catch (error: any) {
    if (error.code === '22P02') {
      return next(new AppError('Invalid person ID format', 400));
    }
    next(error);
  }
};