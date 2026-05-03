import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/AppError.js';
import { withDbContext } from '../../db/withDbContext.js';
import { auditLog, extractFields, AUDIT_FIELD_CONFIGS } from '../../services/audit/audit.service.js';
import { githubService } from '../../services/integrations/github.service.js';

export const getAllProjects = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { search, status, page = '1', limit = '10' } = req.query;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const result = await withDbContext({ personId }, async (tx) => {
      let query = `
        SELECT p.*, per.first_name || ' ' || per.last_name as "ownerName"
        FROM projects p
        JOIN persons per ON p.owner_id = per.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search) {
        params.push(`%${search}%`);
        query += ` AND (p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`;
      }
      if (status) {
        params.push(status);
        query += ` AND p.status = $${params.length}`;
      }

      // Count query for total records
      const countQuery = query.replace(/SELECT p\.\*, per\.first_name.+as "ownerName"/, 'SELECT COUNT(*) as total');
      const countResult = await tx.query(countQuery, params);
      const totalRecords = parseInt(countResult.rows[0].total);

      // Data query with pagination
      params.push(limitNum);
      query += ` ORDER BY p.created_at DESC LIMIT $${params.length}`;
      params.push(offset);
      query += ` OFFSET $${params.length}`;

      const dataResult = await tx.query(query, params);
      
      return {
        projects: dataResult.rows,
        totalRecords,
        totalPages: Math.ceil(totalRecords / limitNum)
      };
    });

    res.json({ 
      success: true, 
      data: result.projects,
      totalRecords: result.totalRecords,
      totalPages: result.totalPages,
      currentPage: pageNum
    });
  } catch (err) {
    next(err);
  }
};

export const createProject = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { name, description, ownerId, status, budget, startDate, endDate, repositoryUrl } = req.body;

    const project = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(
        `INSERT INTO projects (name, description, owner_id, status, budget, start_date, end_date, repository_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [name, description, ownerId, status || 'Planning', budget, startDate, endDate, repositoryUrl]
      );
      
      const newProject = result.rows[0];

      // Log the creation
      const afterData = extractFields(newProject, AUDIT_FIELD_CONFIGS.projects);
      await auditLog(tx, 'projects', newProject.id, 'CREATE', null, afterData, personId);

      return newProject;
    });

    res.status(201).json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

export const getMyProjects = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const projects = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(`
        SELECT p.id, p.name, p.status
        FROM projects p
        JOIN project_assignments pa ON p.id = pa.project_id
        WHERE pa.person_id = $1 AND p.status = 'Active'
        ORDER BY p.name ASC
      `, [personId]);
      return result.rows;
    });
    res.json({ success: true, data: projects });
  } catch (err) {
    next(err);
  }
};

export const getProjectById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;
    const { projectId } = req.params;

    const project = await withDbContext({ personId }, async (tx) => {
      const result = await tx.query(`
        SELECT 
          p.id,
          p.name,
          p.description,
          p.status,
          p.budget,
          p.start_date,
          p.end_date,
          p.repository_url,
          p.created_at,
          p.updated_at,
          per.first_name || ' ' || per.last_name as "ownerName"
        FROM projects p
        JOIN persons per ON p.owner_id = per.id
        WHERE p.id = $1
      `, [projectId]);
      return result.rows[0] || null;
    });

    if (!project) {
      return next(new AppError('Project not found', 404));
    }

    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

export const syncGitHubStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const personId = req.user!.personId;

    const result = await withDbContext({ personId }, async (tx) => {
      // 1. Get Project and Assignments
      const projectRes = await tx.query(`SELECT repository_url FROM projects WHERE id = $1`, [id]);
      const project = projectRes.rows[0];

      if (!project?.repository_url) {
        throw new Error('No repository URL linked to this project');
      }

      const teamRes = await tx.query(`
        SELECT p.email, p.first_name 
        FROM project_assignments pa 
        JOIN persons p ON pa.person_id = p.id 
        WHERE pa.project_id = $1`, [id]
      );
      
      const ppmsEmails = teamRes.rows.map((r: any) => r.email.toLowerCase());

      // 2. Fetch GitHub Data
      const githubData = await githubService.getRepoData(project.repository_url);

      return {
        repoInfo: githubData,
        ppmsTeamCount: ppmsEmails.length,
        isSynced: true // In a real scenario, you'd map GitHub logins to system emails
      };
    });

    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};
