import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/AppError.js';
import { isValidEmail } from '@uruti-hub/shared';
import { isValidEducationLevel } from '../../utils/education.js';
import { withDbContext } from '../../db/withDbContext.js';
import { encrypt, decrypt } from '../../utils/encryption.js';
import { auditLog, extractFields, AUDIT_FIELD_CONFIGS } from '../../services/audit/audit.service.js';
import { getOnboardingQueue } from '../../services/queue/queue.service.js';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import fs from 'fs';
import path from 'path';
import { emailService } from '../../services/email/email.service.js';
import { googleService } from '../../services/integrations/google.service.js';
import { sendNotification } from '../notifications/notification.service.js';

/* -------------------------------------------------------------------------- */
/*                               Helper Guards                                 */
/* -------------------------------------------------------------------------- */

function requireAuth(req: Request) {
  if (!req.user?.personId) {
    throw new AppError('User not authenticated', 401);
  }
  return req.user.personId;
}

/**
 * Helper to decrypt a person object from DB
 */
const decryptPerson = (p: any) => ({
  ...p,
  firstName: decrypt(p.firstName),
  lastName: decrypt(p.lastName),
  email: decrypt(p.email),
  phone: decrypt(p.phone),
  address: decrypt(p.address)
});

/* -------------------------------------------------------------------------- */
/*                              GET ALL PERSONS                                */
/* -------------------------------------------------------------------------- */

export const getAllPersons = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = requireAuth(req);

    const result = await withDbContext({ personId }, async (tx) => {
      const {
        search = '',
        status,
        startDate,
        endDate,
        sortBy = 'createdAt',
        order = 'desc',
        page = '1',
        limit = '10'
      } = req.query;

      const pageNum = Math.max(1, Number(page));
      const limitNum = Math.min(100, Math.max(1, Number(limit)));
      const offset = (pageNum - 1) * limitNum;

      const allowedSortFields = {
        firstName: 'p.first_name',
        lastName: 'p.last_name',
        email: 'p.email',
        status: 'p.status',
        onboardingDate: 'p.onboarding_date',
        createdAt: 'p.created_at',
        updatedAt: 'p.updated_at'
      };

      const sortField =
        allowedSortFields[sortBy as keyof typeof allowedSortFields] ??
        allowedSortFields.createdAt;

      const sortOrder = order === 'asc' ? 'ASC' : 'DESC';

      const conditions: string[] = [];
      const values: any[] = [];
      let idx = 1;

      if (search) {
        conditions.push(`
          (
            LOWER(p.first_name) LIKE $${idx}
            OR LOWER(p.last_name) LIKE $${idx}
            OR LOWER(p.email) LIKE $${idx}
          )
        `);
        values.push(`%${String(search).toLowerCase()}%`);
        idx++;
      }

      if (status) {
        conditions.push(`p.status = $${idx++}`);
        values.push(status);
      }

      if (startDate) {
        conditions.push(`p.onboarding_date >= $${idx++}`);
        values.push(startDate);
      }

      if (endDate) {
        conditions.push(`p.onboarding_date <= $${idx++}`);
        values.push(endDate);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      const count = await tx.query(
        `SELECT COUNT(*) FROM persons p ${where}`,
        values
      );

      const rows = await tx.query(
        `
        SELECT
          p.id,
          p.first_name AS "firstName",
          p.last_name AS "lastName",
          p.email,
          p.phone,
          p.address,
          p.education,
          p.portfolio_url AS "portfolioUrl",
          p.status,
          p.onboarding_date AS "onboardingDate",
          p.offboarding_date AS "offboardingDate",
          p.created_at AS "createdAt",
          p.updated_at AS "updatedAt",
          u.role,
          (
            SELECT assignment_type 
            FROM assignments a 
            WHERE a.person_id = p.id 
            ORDER BY a.created_at DESC 
            LIMIT 1
          ) AS "assignmentType"
        FROM persons p
        LEFT JOIN users u ON u.person_id = p.id
        ${where}
        ORDER BY ${sortField} ${sortOrder}
        LIMIT $${idx} OFFSET $${idx + 1}
        `,
        [...values, limitNum, offset]
      );

      return {
        data: rows.rows.map(decryptPerson),
        total: Number(count.rows[0].count),
        page: pageNum,
        limit: limitNum
      };
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

/* -------------------------------------------------------------------------- */
/*                               GET PERSON BY ID                              */
/* -------------------------------------------------------------------------- */

export const getPersonById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = requireAuth(req);
    const { id } = req.params;
    const userRole = req.user?.role;

    // Authorization: 
    // - Admin can view any profile
    // - Manager can view their own profile and their supervised team members
    // - Other users can only view their own profile
    if (userRole !== 'admin') {
      // Not admin - check if it's their own profile
      if (personId !== id) {
        // Not their own profile - check if manager viewing team member
        if (userRole === 'manager') {
          const isTeamMember = await withDbContext({ personId }, async (tx) => {
            const result = await tx.query(
              'SELECT 1 FROM assignments WHERE supervisor_id = $1 AND person_id = $2 LIMIT 1',
              [personId, id]
            );
            return result.rows.length > 0;
          });

          if (!isTeamMember) {
            throw new AppError('You do not have permission to view this person\'s profile', 403);
          }
        } else {
          // Regular user cannot view other profiles
          throw new AppError('You do not have permission to view this person\'s profile', 403);
        }
      }
    }

    const person = await withDbContext({ personId }, async (tx) => {
      const r = await tx.query(
        `
        SELECT
          id,
          first_name AS "firstName",
          last_name AS "lastName",
          email,
          phone,
          address,
          education,
          portfolio_url AS "portfolioUrl",
          status,
          onboarding_date AS "onboardingDate",
          offboarding_date AS "offboardingDate",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM persons
        WHERE id = $1
        `,
        [id]
      );
      return r.rows[0] ?? null;
    });

    if (!person) throw new AppError('Person not found', 404);

    res.json({ success: true, data: decryptPerson(person) });
  } catch (err) {
    next(err);
  }
};

/* -------------------------------------------------------------------------- */
/*                               CREATE PERSON                                 */
/* -------------------------------------------------------------------------- */

export const createPerson = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = requireAuth(req);

    const {
      firstName,
      lastName,
      email,
      phone,
      address,
      education,
      portfolioUrl,
      onboardingDate
    } = req.body;

    if (!isValidEmail(email)) {
      throw new AppError('Invalid email format', 400);
    }

    if (!isValidEducationLevel(education)) {
      throw new AppError('Invalid education level', 400);
    }

    const person = await withDbContext({ personId }, async (tx) => {
      const r = await tx.query(
        `
        INSERT INTO persons (
          first_name, last_name, email, phone,
          address, education, portfolio_url, onboarding_date
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        RETURNING *
        `,
        [
          encrypt(firstName),
          encrypt(lastName),
          encrypt(email),
          phone ? encrypt(phone) : null,
          address ? encrypt(address) : null,
          education ?? null,
          portfolioUrl ?? null,
          onboardingDate ?? null
        ]
      );

      const newPerson = r.rows[0];

      // Log the creation to audit_logs
      const afterData = extractFields(newPerson, ['id', 'first_name', 'last_name', 'email', 'status', 'onboarding_date']);
      await auditLog(tx, 'persons', newPerson.id, 'CREATE', null, afterData, personId);

      return newPerson;
    });

    // Decrypt for response
    const decryptedPerson = decryptPerson(person);

    // Respond immediately to the client
    res.status(201).json({ success: true, data: decryptedPerson });

    // --- ASYNC ONBOARDING WORKFLOW ---
    // Dispatch background job for onboarding tasks:
    // - Send welcome email
    // - Google Workspace provisioning
    // - Slack invitation
    // This runs asynchronously, so if any service fails, it doesn't block the API response
    const queue = getOnboardingQueue();
    if (queue) {
      await queue.add(
        'onboard-person',
        {
          personId: person.id,
          email: decryptedPerson.email,
          firstName: decryptedPerson.firstName,
          lastName: decryptedPerson.lastName,
          createdBy: personId // The admin/manager who created the person
        },
        {
          attempts: 3, // Retry 3 times on failure
          backoff: {
            type: 'exponential',
            delay: 1000 // 1s, 2s, 4s...
          },
          removeOnComplete: 100, // Keep only last 100 completed jobs
          removeOnFail: 500 // Keep last 500 failed jobs for debugging
        }
      );
      console.log(`📤 Onboarding job queued for ${decryptedPerson.email}`);
    } else if (process.env.NODE_ENV !== 'production') {
      console.log(`⚠️  Queue unavailable - onboarding job NOT queued for ${decryptedPerson.email} (development mode)`);
    }

  } catch (err) {
    next(err);
  }
};

/* -------------------------------------------------------------------------- */
/*                               UPDATE PERSON                                 */
/* -------------------------------------------------------------------------- */

export const updatePerson = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = requireAuth(req);
    const { id } = req.params;

    const fields: string[] = [];
    const values: any[] = [];
    let i = 1;

    const piiFields = ['firstName', 'lastName', 'email', 'phone', 'address'];

    for (const [key, value] of Object.entries(req.body)) {
      if (value === undefined) continue;

      if (key === 'email' && !isValidEmail(value as string)) {
        throw new AppError('Invalid email format', 400);
      }

      if (key === 'education' && !isValidEducationLevel(value as string)) {
        throw new AppError('Invalid education level', 400);
      }

      const map: Record<string, string> = {
        firstName: 'first_name',
        lastName: 'last_name',
        portfolioUrl: 'portfolio_url',
        onboardingDate: 'onboarding_date',
        offboardingDate: 'offboarding_date'
      };

      fields.push(`${map[key] ?? key} = $${i++}`);
      // Encrypt PII fields
      values.push(piiFields.includes(key) ? encrypt(value as string) : value);
    }

    if (!fields.length) throw new AppError('No fields to update', 400);

    const updated = await withDbContext({ personId }, async (tx) => {
      // Fetch before data for audit log
      const beforeResult = await tx.query(
        `SELECT * FROM persons WHERE id = $1`,
        [id]
      );
      const beforePerson = beforeResult.rows[0] ?? null;

      if (!beforePerson) return null;

      const r = await tx.query(
        `
        UPDATE persons
        SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP
        WHERE id = $${i}
        RETURNING
          id,
          first_name AS "firstName",
          last_name AS "lastName",
          email,
          phone,
          address,
          education,
          portfolio_url AS "portfolioUrl",
          status,
          onboarding_date AS "onboardingDate",
          offboarding_date AS "offboardingDate",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        `,
        [...values, id]
      );

      const afterPerson = r.rows[0];

      // Log the update with before/after states
      const beforeData = extractFields(beforePerson, AUDIT_FIELD_CONFIGS.persons);
      const afterData = extractFields(afterPerson, AUDIT_FIELD_CONFIGS.persons);
      await auditLog(tx, 'persons', id, 'UPDATE', beforeData, afterData, personId);

      return afterPerson;
    });

    if (!updated) throw new AppError('Person not found', 404);

    res.json({ success: true, data: decryptPerson(updated) });
  } catch (err) {
    next(err);
  }
};

/* -------------------------------------------------------------------------- */
/*                         ACTIVATE / DEACTIVATE PERSON                         */
/* -------------------------------------------------------------------------- */

export const deactivatePerson = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = requireAuth(req);
    const { id } = req.params;

    const person = await withDbContext({ personId }, async (tx) => {
      // Fetch before data
      const beforeResult = await tx.query(
        `SELECT * FROM persons WHERE id = $1`,
        [id]
      );
      const beforePerson = beforeResult.rows[0] ?? null;

      if (!beforePerson) return null;

      const r = await tx.query(
        `
        UPDATE persons
        SET status = 'Inactive',
            offboarding_date = COALESCE(offboarding_date, CURRENT_DATE),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING
          id,
          first_name AS "firstName",
          last_name AS "lastName",
          email,
          phone,
          address,
          education,
          portfolio_url AS "portfolioUrl",
          status,
          onboarding_date AS "onboardingDate",
          offboarding_date AS "offboardingDate",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        `,
        [id]
      );
      const afterPerson = r.rows[0] ?? null;

      // Log the deactivation
      if (afterPerson) {
        const beforeData = extractFields(beforePerson, ['status', 'offboarding_date']);
        const afterData = extractFields(afterPerson, ['status', 'offboarding_date']);
        await auditLog(tx, 'persons', id, 'UPDATE', beforeData, afterData, personId);
      }

      return afterPerson;
    });

    if (!person) throw new AppError('Person not found', 404);

    res.json({ success: true, data: decryptPerson(person) });
  } catch (err) {
    next(err);
  }
};

export const reactivatePerson = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = requireAuth(req);
    const { id } = req.params;

    const person = await withDbContext({ personId }, async (tx) => {
      // Fetch before data
      const beforeResult = await tx.query(
        `SELECT * FROM persons WHERE id = $1`,
        [id]
      );
      const beforePerson = beforeResult.rows[0] ?? null;

      if (!beforePerson) return null;

      const r = await tx.query(
        `
        UPDATE persons
        SET status = 'Active',
            offboarding_date = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING
          id,
          first_name AS "firstName",
          last_name AS "lastName",
          email,
          phone,
          address,
          education,
          portfolio_url AS "portfolioUrl",
          status,
          onboarding_date AS "onboardingDate",
          offboarding_date AS "offboardingDate",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        `,
        [id]
      );
      const afterPerson = r.rows[0] ?? null;

      // Log the reactivation
      if (afterPerson) {
        const beforeData = extractFields(beforePerson, ['status', 'offboarding_date']);
        const afterData = extractFields(afterPerson, ['status', 'offboarding_date']);
        await auditLog(tx, 'persons', id, 'UPDATE', beforeData, afterData, personId);
      }

      return afterPerson;
    });

    if (!person) throw new AppError('Person not found', 404);

    res.json({ success: true, data: decryptPerson(person) });
  } catch (err) {
    next(err);
  }
};

/* -------------------------------------------------------------------------- */
/*                          CSV UPLOAD & BULK IMPORT                            */
/* -------------------------------------------------------------------------- */

// CSV Upload Configuration
const uploadDir = path.join(process.cwd(), 'uploads', 'csv');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const csvStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    cb(null, `persons-${uniqueSuffix}-${file.originalname}`);
  }
});

export const csvUpload = multer({
  storage: csvStorage,
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'text/csv' && !file.originalname.endsWith('.csv')) {
      return cb(new Error('Only CSV files are allowed'));
    }
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// Types for CSV import
interface CSVRow {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: string;
  education?: string;
  portfolioUrl?: string;
  status?: string;
  onboardingDate?: string;
}

interface ImportResult {
  row: number;
  data?: any;
  error?: string;
}

export const bulkImportPersons = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let filePath: string | undefined;

  try {
    const authUser = req.user;

    if (!authUser?.personId) {
      return next(new AppError('User not authenticated', 401));
    }

    if (!req.file) {
      return next(new AppError('Please upload a CSV file', 400));
    }

    filePath = req.file.path;

    // Read & parse CSV
    const fileContent = fs.readFileSync(filePath, 'utf-8');

    const records: CSVRow[] = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true
    });

    if (!records.length) {
      throw new AppError('CSV file is empty', 400);
    }

    const results: ImportResult[] = [];
    const successful: any[] = [];
    const failed: ImportResult[] = [];

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const rowNumber = i + 2; // header offset

      try {
        // ---------- Validation ----------
        if (!row.firstName?.trim()) throw new Error('firstName is required');
        if (!row.lastName?.trim()) throw new Error('lastName is required');
        if (!row.email?.trim()) throw new Error('email is required');

        if (!isValidEmail(row.email.trim())) {
          throw new Error('Invalid email format');
        }

        const status = row.status?.trim() || 'Active';
        if (!['Active', 'Inactive'].includes(status)) {
          throw new Error('status must be Active or Inactive');
        }

        let onboardingDate: string | null = null;
        if (row.onboardingDate?.trim()) {
          const d = new Date(row.onboardingDate);
          if (isNaN(d.getTime())) {
            throw new Error('Invalid onboardingDate format');
          }
          onboardingDate = d.toISOString();
        }

        // ---------- DB Transaction ----------
        const importedPerson = await withDbContext(
          { personId: authUser.personId },
          async (tx) => {
            // Check duplicate email
            // NOTE: With encrypted emails (random IV), exact match won't work.
            // TODO: Add email_hash column (SHA256) for efficient duplicate detection.
            // For now, fetch all emails, decrypt, and compare (performance warning for large datasets)
            const allEmails = await tx.query(
              `SELECT id, email FROM persons`
            );

            const normalizedEmail = row.email.trim().toLowerCase();
            for (const existingPerson of allEmails.rows) {
              if (decrypt(existingPerson.email).toLowerCase() === normalizedEmail) {
                throw new Error('Email already exists');
              }
            }

            // Duplicate check passed

            const result = await tx.query(
              `
              INSERT INTO persons (
                first_name,
                last_name,
                email,
                phone,
                address,
                education,
                portfolio_url,
                status,
                onboarding_date
              )
              VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
              RETURNING
                id,
                first_name as "firstName",
                last_name as "lastName",
                email,
                phone,
                address,
                education,
                portfolio_url as "portfolioUrl",
                status,
                onboarding_date as "onboardingDate",
                created_at as "createdAt"
              `,
              [
                encrypt(row.firstName.trim()),
                encrypt(row.lastName.trim()),
                encrypt(row.email.trim()),
                row.phone?.trim() ? encrypt(row.phone.trim()) : null,
                row.address?.trim() ? encrypt(row.address.trim()) : null,
                row.education?.trim() || null,
                row.portfolioUrl?.trim() || null,
                status,
                onboardingDate
              ]
            );

            return result.rows[0];
          }
        );

        // Decrypt PII fields before adding to successful array
        const decryptedImportedPerson = decryptPerson(importedPerson);
        successful.push(decryptedImportedPerson);
        results.push({ row: rowNumber, data: decryptedImportedPerson });
        
        // TODO: Consider sending welcome emails in bulk import
        // For now, we skip emails to avoid overloading SMTP with mass imports
        // Future: Queue-based email system or batch email sending

      } catch (err: any) {
        failed.push({
          row: rowNumber,
          error: err.message || 'Unknown error',
          data: row
        });
      }
    }

    // Cleanup file
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.status(200).json({
      success: true,
      message: `Import completed`,
      data: {
        total: records.length,
        successful: successful.length,
        failed: failed.length,
        imported: successful,
        errors: failed
      }
    });

  } catch (error) {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    next(error);
  }
};

/* -------------------------------------------------------------------------- */
/*                             CSV EXPORT (FIXED)                               */
/* -------------------------------------------------------------------------- */

export const exportPersonsCSV = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = requireAuth(req);

    const rows = await withDbContext({ personId }, async (tx) => {
      const r = await tx.query(`SELECT * FROM persons ORDER BY created_at DESC`);
      return r.rows;
    });

    const header = [
      'firstName','lastName','email','phone','address',
      'education','portfolioUrl','status','onboardingDate','offboardingDate'
    ];

    // Decrypt PII fields before export
    const decryptedRows = rows.map((p: any) => ({
      ...p,
      first_name: decrypt(p.first_name),
      last_name: decrypt(p.last_name),
      email: decrypt(p.email),
      phone: p.phone ? decrypt(p.phone) : null,
      address: p.address ? decrypt(p.address) : null
    }));

    const csv = [
      header.join(','),
      ...decryptedRows.map((p: any) =>
        [
          p.first_name,
          p.last_name,
          p.email,
          p.phone,
          p.address,
          p.education,
          p.portfolio_url,
          p.status,
          p.onboarding_date,
          p.offboarding_date
        ].map(v => `"${v ?? ''}"`).join(',')
      )
    ].join('\n');

    res
      .setHeader('Content-Type', 'text/csv')
      .setHeader('Content-Disposition', `attachment; filename=persons_${Date.now()}.csv`)
      .send(csv);
  } catch (err) {
    next(err);
  }
};

/* -------------------------------------------------------------------------- */
/*                        GDPR DATA EXPORT (Personal Data)                     */
/* -------------------------------------------------------------------------- */

export const exportPersonData = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const requestorId = req.user!.personId;
    const requestorRole = req.user!.role;
    
    // Authorization: Only Admin or the User themselves
    // First, we need to check if the requestor owns this personId
    if (requestorRole !== 'admin' && requestorId !== id) {
      return next(new AppError('Unauthorized to export this data', 403));
    }

    const data = await withDbContext({ personId: requestorId }, async (tx) => {
      // 1. Profile
      const profileRes = await tx.query('SELECT * FROM persons WHERE id = $1', [id]);
      if (profileRes.rows.length === 0) throw new AppError('Person not found', 404);
      
      const profile = decryptPerson({
        ...profileRes.rows[0],
        firstName: profileRes.rows[0].first_name,
        lastName: profileRes.rows[0].last_name
      });

      // 2. Assignments
      const assignRes = await tx.query('SELECT * FROM assignments WHERE person_id = $1', [id]);
      
      // 3. Project Allocations
      const projRes = await tx.query(`
        SELECT pa.*, p.name as project_name 
        FROM project_assignments pa 
        JOIN projects p ON pa.project_id = p.id 
        WHERE pa.person_id = $1
      `, [id]);

      // 4. Time Logs
      const timeRes = await tx.query('SELECT * FROM time_logs WHERE person_id = $1', [id]);

      return {
        exportType: 'GDPR Data Export',
        generatedAt: new Date().toISOString(),
        personId: id,
        profile,
        assignments: assignRes.rows,
        projectAllocations: projRes.rows,
        timeLogs: timeRes.rows
      };
    });

    // Send as JSON file download
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="gdpr_export_person_${id}_${Date.now()}.json"`);
    res.send(JSON.stringify(data, null, 2));

  } catch (err) {
    next(err);
  }
};
