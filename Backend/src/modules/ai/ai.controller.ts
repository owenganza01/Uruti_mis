import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../../types/AuthRequest.js';
import { withDbContext } from '../../db/withDbContext.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import Groq from 'groq-sdk';

// Initialize Groq
const apiKey = process.env.GROQ_API_KEY || '';
console.log('AI System Initializing with Groq Key starting with:', apiKey.substring(0, 7));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Check if API key is configured
if (!process.env.GROQ_API_KEY) {
  logger.warn('GROQ_API_KEY is not configured. AI features will not work.');
}

/**
 * Database Schema for AI Context
 * This schema is provided to the AI model so it understands the structure
 */
const DATABASE_SCHEMA = `
You have access to a PostgreSQL database with the following schema:

1. persons (id, first_name, last_name, email, phone, address, education, portfolio_url, status, onboarding_date, offboarding_date)
2. users (id, person_id, email, password_hash, role, last_login)
3. projects (id, name, description, owner_id, status, budget, start_date, end_date, repository_url)
4. assignments (id, person_id, supervisor_id, assignment_type, employment_type, start_date, end_date, hours_per_week, stipend_amount, status)
5. project_assignments (id, person_id, project_id, role, allocation_pct, start_date, end_date)
6. milestones (id, project_id, name, description, due_date, completed_date, status)
7. time_logs (id, person_id, project_id, date, hours, activity_type, description, billable, approved)

Status values:
- persons: Active, Inactive
- projects: Planning, Active, On Hold, Completed, Cancelled
- assignments: Pending, Active, Completed, Cancelled
- milestones: Not Started, In Progress, Completed
- time_logs: uses billable and approved booleans
`;

/**
 * System prompt for the AI
 * Instructs the AI how to generate safe, valid SQL queries
 */
const SYSTEM_PROMPT = `You are an SQL query expert for a People & Project Management System. 
${DATABASE_SCHEMA}

CRITICAL RULES:
1. ONLY generate SELECT queries - NO INSERT, UPDATE, DELETE, or DROP
2. ALWAYS use proper SQL syntax with correct table and column names
3. Use parameterized queries with $1, $2, etc. for any user input
4. Return ONLY a valid JSON object - no other text, no preamble

IMPORTANT: Respond with ONLY this JSON format:
{"query": "SELECT ....", "isValid": true, "explanation": "..."}
or if invalid:
{"query": null, "isValid": false, "explanation": "..."}`;

/**
 * System prompt for form command processing
 * Instructs the AI how to extract form data from natural language
 */
const FORM_PROCESSING_PROMPT = `You are a form data extraction AI for a People & Project Management System.

Your job is to:
1. Understand the user's intent from natural language input
2. Extract structured data for form submission
3. Return only valid JSON with the detected intent and extracted data

SUPPORTED INTENTS:
1. CREATE_PERSON: Extract person details (first_name, last_name, email, phone)
2. CREATE_PROJECT: Extract project details (name, description, budget, start_date, end_date)
3. SEARCH: Extract search query and type (searchTerm, searchType: 'people' | 'projects')

RESPONSE FORMAT:
{
  "intent": "CREATE_PERSON" | "CREATE_PROJECT" | "SEARCH" | null,
  "data": { ...extracted fields },
  "confidence": 0.0-1.0
}

EXAMPLES:
- "Add person John Doe john@email.com" → CREATE_PERSON with {first_name: "John", last_name: "Doe", email: "john@email.com"}
- "Create project Website Redesign budget 50000" → CREATE_PROJECT with {name: "Website Redesign", budget: "50000"}
- "Find React developers" → SEARCH with {searchTerm: "React", searchType: "people"}

CRITICAL: Always ask for clarification if intent is unclear. Return only valid JSON.`;

/**
 * Validate that a query is a SELECT query (safety check)
 */
function isSafeQuery(query: string): boolean {
  const trimmed = query.trim().toUpperCase();
  
  // Block dangerous commands
  const blockedKeywords = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'CREATE', 'TRUNCATE', 'EXEC', 'EXECUTE'];
  for (const keyword of blockedKeywords) {
    if (trimmed.includes(keyword)) {
      return false;
    }
  }
  
  // Must be a SELECT query
  if (!trimmed.startsWith('SELECT')) {
    return false;
  }
  
  return true;
}

/**
 * Extract parameters from the query for logging
 */
function extractQueryInfo(query: string): { tables: string[], isParameterized: boolean } {
  const tables: string[] = [];
  const fromMatch = query.match(/FROM\s+(\w+)/gi);
  if (fromMatch) {
    tables.push(...fromMatch.map(m => m.replace(/FROM\s+/i, '')));
  }
  
  const isParameterized = /\$\d+/.test(query);
  return { tables, isParameterized };
}

/**
 * Clean JSON response from AI (handles wrapped content)
 */
function cleanJSONResponse(text: string): string {
  // Remove markdown code blocks if present
  let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
  // Remove leading/trailing whitespace
  return cleaned.trim();
}

/**
 * Helper function to safely get person ID from authenticated request
 * Throws an error if user or personId is not available
 */
function getPersonIdFromRequest(req: AuthRequest): string {
  const personId = req.user?.personId || req.user?.person_id;
  
  if (!personId) {
    throw new AppError('User authentication information is incomplete', 401);
  }
  
  return personId;
}

/**
 * POST /api/v1/ai/command
 * Process natural language command and generate/execute SQL query
 */
export async function handleCommand(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { query } = req.body;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid query parameter'
      });
    }
    
    if (query.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Query cannot be empty'
      });
    }

    // Check if API key is configured
    if (!process.env.GROQ_API_KEY) {
      logger.error('GROQ_API_KEY is not configured');
      return res.status(500).json({
        success: false,
        error: 'AI service not configured',
        explanation: 'Groq API key is missing. Please set GROQ_API_KEY in environment variables.'
      });
    }
    
    // Call Groq API to generate SQL
    logger.info(`Processing AI command: ${query.substring(0, 100)}`);
    
    try {
      logger.info('Calling Groq API with query', { queryPreview: query.substring(0, 100) });
      
      const chatCompletion = await groq.chat.completions.create({
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: query }
        ],
        model: process.env.GROQ_MODEL || 'llama3-8b-8192',
        response_format: { type: 'json_object' }
      });
      
      // Extract the response text
      const responseText = chatCompletion.choices[0].message.content || '{}';
      
      // Clean and parse JSON
      const cleanedResponse = cleanJSONResponse(responseText);
      
      let sqlResponse;
      try {
        sqlResponse = JSON.parse(cleanedResponse);
      } catch (parseError) {
        logger.error('Failed to parse AI response as JSON', { 
          responseText,
          cleanedResponse,
          error: parseError
        });
        return res.status(500).json({
          success: false,
          error: 'AI response format error',
          details: 'Could not parse AI generated response',
          rawResponse: responseText.substring(0, 200)
        });
      }
      
      // Check if the AI determined the query as invalid
      if (!sqlResponse.isValid || !sqlResponse.query) {
        return res.status(400).json({
          success: false,
          explanation: sqlResponse.explanation,
          cannotExecute: true
        });
      }
      
      // Safety check: ensure it's a SELECT query
      if (!isSafeQuery(sqlResponse.query)) {
        logger.warn('Blocked unsafe query attempt', { 
          userQuery: query, 
          generatedQuery: sqlResponse.query 
        });
        return res.status(403).json({
          success: false,
          error: 'Query contains unsafe operations',
          explanation: 'Only SELECT queries are allowed'
        });
      }
      
      // Log query info
      const queryInfo = extractQueryInfo(sqlResponse.query);
      logger.info('Executing AI-generated query', { 
        tables: queryInfo.tables,
        isParameterized: queryInfo.isParameterized
      });
      
      // Get person ID safely
      const personId = getPersonIdFromRequest(req);
      
      // Execute the query against the database
      const result = await withDbContext({ personId }, async (tx) => {
        const queryResult = await tx.query(sqlResponse.query);
        return queryResult.rows as any[];
      });
      
      res.json({
        success: true,
        data: result,
        explanation: sqlResponse.explanation,
        rowCount: (result as any[]).length
      });
    } catch (aiError: any) {
      console.error("--- GROQ API DIAGNOSTICS ---");
      console.error("Error Message:", aiError.message);
      console.error("Error Status:", aiError.status);
      console.error("------------------------------");
      
      logger.error('Groq AI API error', { 
        message: aiError.message,
        status: aiError.status,
        code: aiError.code
      });
      return res.status(500).json({
        success: false,
        error: 'AI service error',
        details: aiError.message || 'Failed to reach AI service',
        errorCode: aiError.status || aiError.code
      });
    }
    
  } catch (err) {
    logger.error('AI command processing error', { error: err });
    next(err);
  }
}

/**
 * POST /api/v1/ai/available-people
 * Find people with availability (allocation < 100%)
 */
export async function getAvailablePeople(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const personId = getPersonIdFromRequest(req);
    const query = `
      SELECT 
        p.id,
        p.first_name,
        p.last_name,
        p.email,
        COALESCE(SUM(pa.allocation_pct), 0) as total_allocation,
        ROUND(100 - COALESCE(SUM(pa.allocation_pct), 0)) as available_pct,
        COUNT(DISTINCT pa.project_id) as active_projects
      FROM persons p
      LEFT JOIN project_assignments pa ON p.id = pa.person_id 
        AND pa.end_date IS NULL 
        AND CURRENT_DATE >= pa.start_date
      WHERE p.status = 'Active'
      GROUP BY p.id, p.first_name, p.last_name, p.email
      HAVING COALESCE(SUM(pa.allocation_pct), 0) < 100
      ORDER BY available_pct DESC
    `;
    
    const result = await withDbContext({ personId }, async (tx) => {
      return tx.query(query);
    });
    
    const rows = (result as any).rows as any[];
    res.json({
      success: true,
      data: rows,
      count: rows.length,
      action: 'SHOW_AVAILABLE_WORKFORCE'
    });
    
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/ai/risk-projects
 * Find projects at risk (overdue or behind on milestones)
 */
export async function getRiskProjects(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const personId = getPersonIdFromRequest(req);
    const query = `
      SELECT 
        p.id,
        p.name,
        p.status,
        p.start_date,
        p.end_date,
        COUNT(DISTINCT m.id) as total_milestones,
        COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END) as completed_milestones,
        ROUND(
          COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END)::numeric / 
          NULLIF(COUNT(DISTINCT m.id), 0) * 100
        ) as milestone_completion_pct,
        CASE 
          WHEN p.end_date < CURRENT_DATE AND p.status != 'Completed' THEN 'OVERDUE'
          WHEN (p.end_date - CURRENT_DATE) < 7 
            AND p.status != 'Completed' THEN 'DUE_SOON'
          WHEN COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END)::numeric / 
            NULLIF(COUNT(DISTINCT m.id), 0) < 0.5 
            AND (p.end_date - CURRENT_DATE) < 
            ((p.end_date - p.start_date)::numeric * 0.8) THEN 'HIGH_RISK'
          ELSE 'ON_TRACK'
        END as risk_level
      FROM projects p
      LEFT JOIN milestones m ON p.id = m.project_id
      WHERE p.status IN ('Planning', 'Active')
      GROUP BY p.id, p.name, p.status, p.start_date, p.end_date
      HAVING COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END)::numeric / 
             NULLIF(COUNT(DISTINCT m.id), 0) < 0.9
             OR p.end_date < CURRENT_DATE
      ORDER BY p.end_date ASC
    `;
    
    const result = await withDbContext({ personId }, async (tx) => {
      return tx.query(query);
    });
    
    const rows = (result as any).rows as any[];
    res.json({
      success: true,
      data: rows,
      count: rows.length,
      action: 'SHOW_RISK_ALERT'
    });
    
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/ai/project-health
 * Calculate project health scores
 */
export async function getProjectHealth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const personId = getPersonIdFromRequest(req);
    const { projectId } = req.body;
    
    if (!projectId) {
      return res.status(400).json({
        success: false,
        error: 'projectId is required'
      });
    }
    
    const query = `
      SELECT 
        p.id,
        p.name,
        p.status,
        p.start_date,
        p.end_date,
        COUNT(DISTINCT m.id) as total_milestones,
        COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END) as completed_milestones,
        ROUND(
          COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END)::numeric / 
          NULLIF(COUNT(DISTINCT m.id), 0) * 100, 2
        ) as milestone_completion_pct,
        (CURRENT_DATE - p.start_date)::int as days_elapsed,
        (p.end_date - p.start_date)::int as total_days,
        ROUND(
          (CURRENT_DATE - p.start_date)::numeric / 
          NULLIF((p.end_date - p.start_date), 0) * 100, 2
        ) as time_elapsed_pct,
        CASE 
          WHEN p.status = 'Completed' THEN 'COMPLETED'
          WHEN COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END)::numeric / 
            NULLIF(COUNT(DISTINCT m.id), 0) < 0.5 
            AND (CURRENT_DATE - p.start_date)::numeric / 
            NULLIF((p.end_date - p.start_date), 0) > 0.8 THEN 'HIGH_RISK'
          WHEN COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END)::numeric / 
            NULLIF(COUNT(DISTINCT m.id), 0) < 0.75 
            AND (CURRENT_DATE - p.start_date)::numeric / 
            NULLIF((p.end_date - p.start_date), 0) > 0.5 THEN 'MEDIUM_RISK'
          ELSE 'HEALTHY'
        END as health_status
      FROM projects p
      LEFT JOIN milestones m ON p.id = m.project_id
      WHERE p.id = $1::uuid
      GROUP BY p.id, p.name, p.status, p.start_date, p.end_date
    `;
    
    const result = await withDbContext({ personId }, async (tx) => {
      return tx.query(query, [projectId]);
    });
    
    const rows = (result as any).rows as any[];
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }
    
    const projectHealth = rows[0];
    
    res.json({
      success: true,
      data: {
        id: projectHealth.id,
        name: projectHealth.name,
        status: projectHealth.status,
        progressMetrics: {
          milestoneCompletionPct: projectHealth.milestone_completion_pct || 0,
          timeElapsedPct: projectHealth.time_elapsed_pct || 0,
          totalMilestones: projectHealth.total_milestones,
          completedMilestones: projectHealth.completed_milestones
        },
        healthStatus: projectHealth.health_status,
        riskIndicators: {
          isHighRisk: projectHealth.health_status === 'HIGH_RISK',
          isMediumRisk: projectHealth.health_status === 'MEDIUM_RISK',
          isHealthy: projectHealth.health_status === 'HEALTHY' || projectHealth.health_status === 'COMPLETED'
        }
      }
    });
    
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/ai/process-form-command
 * Process Natural Language command and extract/create form data
 * Examples:
 * - "Add person John Doe john@email.com"
 * - "Create project Website Redesign budget 50000"
 * - "Find available developers"
 */
export async function processFormCommand(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { command } = req.body;

    if (!command || typeof command !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid command parameter'
      });
    }

    if (command.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Command cannot be empty'
      });
    }

    // Check if API key is configured
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'AI service not configured'
      });
    }

    logger.info(`Processing form command: ${command.substring(0, 100)}`);

    try {
      // Call Groq to extract form intent and data
      const chatCompletion = await groq.chat.completions.create({
        messages: [
          { role: 'system', content: FORM_PROCESSING_PROMPT },
          { role: 'user', content: command }
        ],
        model: process.env.GROQ_MODEL || 'llama3-8b-8192',
        response_format: { type: 'json_object' }
      });

      const responseText = chatCompletion.choices[0].message.content || '{}';
      const cleanedResponse = cleanJSONResponse(responseText);

      let formData;
      try {
        formData = JSON.parse(cleanedResponse);
      } catch (parseError) {
        logger.error('Failed to parse form response', { responseText });
        return res.status(500).json({
          success: false,
          error: 'Failed to parse AI response'
        });
      }

      // Route based on intent
      if (formData.intent === 'CREATE_PERSON') {
        return handleCreatePerson(req, res, next, formData.data);
      } else if (formData.intent === 'CREATE_PROJECT') {
        return handleCreateProject(req, res, next, formData.data);
      } else if (formData.intent === 'SEARCH') {
        return handleSearchCommand(req, res, next, formData.data);
      }

      res.json({
        success: false,
        error: 'Could not determine intent from command',
        formData,
        message: 'Please try: "Add person [name] [email]" or "Create project [name]"'
      });

    } catch (aiError: any) {
      logger.error('AI form processing error', { error: aiError.message });
      return res.status(500).json({
        success: false,
        error: 'AI service error',
        details: aiError.message
      });
    }

  } catch (err) {
    next(err);
  }
}

/**
 * Handle CREATE_PERSON intent
 * Extracts person data and creates a new person record
 */
async function handleCreatePerson(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
  extractedData: any
) {
  try {
    const personId = getPersonIdFromRequest(req);
    const { first_name, last_name, email, phone } = extractedData;

    // Validate required fields
    if (!first_name || !last_name || !email) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields',
        required: ['first_name', 'last_name', 'email'],
        received: extractedData
      });
    }

    const result = await withDbContext({ personId }, async (tx) => {
      // Check if email already exists
      const existing = await tx.query('SELECT id FROM persons WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        throw new AppError('Person with this email already exists', 400);
      }

      // Insert new person
      const personResult = await tx.query(
        `INSERT INTO persons (first_name, last_name, email, phone, status, onboarding_date)
         VALUES ($1, $2, $3, $4, 'Active', CURRENT_DATE)
         RETURNING id, first_name, last_name, email, phone`,
        [first_name, last_name, email, phone || null]
      );

      return personResult.rows[0];
    });

    res.json({
      success: true,
      intent: 'CREATE_PERSON',
      data: result,
      explanation: `Successfully created person: ${first_name} ${last_name}`,
      message: 'AI has automatically filled and submitted the form.',
      actionRequired: false
    });

  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        success: false,
        error: err.message
      });
    }
    next(err);
  }
}

/**
 * Handle CREATE_PROJECT intent
 * Extracts project data and creates a new project
 */
async function handleCreateProject(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
  extractedData: any
) {
  try {
    const personId = getPersonIdFromRequest(req);
    const { name, description, budget, start_date, end_date } = extractedData;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Project name is required',
        received: extractedData
      });
    }

    const result = await withDbContext({ personId }, async (tx) => {
      const projectResult = await tx.query(
        `INSERT INTO projects (name, description, owner_id, status, budget, start_date, end_date)
         VALUES ($1, $2, $3, 'Planning', $4, $5, $6)
         RETURNING id, name, description, status, budget, start_date, end_date`,
        [
          name,
          description || null,
          req.user!.personId,
          budget ? parseFloat(budget) : null,
          start_date || null,
          end_date || null
        ]
      );

      return projectResult.rows[0] as any;
    });

    res.json({
      success: true,
      intent: 'CREATE_PROJECT',
      data: result,
      explanation: `Successfully created project: ${name}`,
      message: 'AI has automatically filled and submitted the form.',
      actionRequired: false
    });

  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        success: false,
        error: err.message
      });
    }
    next(err);
  }
}

/**
 * Handle SEARCH intent
 * Converts plain English search into SQL query
 */
async function handleSearchCommand(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
  extractedData: any
) {
  try {
    const personId = getPersonIdFromRequest(req);
    const { searchTerm, searchType } = extractedData;

    let query = '';

    if (searchType === 'people' || !searchType) {
      // Search people
      query = `
        SELECT id, first_name, last_name, email, status
        FROM persons
        WHERE status = 'Active'
          AND (LOWER(first_name || ' ' || last_name) LIKE $1
               OR LOWER(email) LIKE $1)
        LIMIT 20
      `;
    } else if (searchType === 'projects') {
      // Search projects
      query = `
        SELECT id, name, description, status, budget
        FROM projects
        WHERE (LOWER(name) LIKE $1
               OR LOWER(description) LIKE $1)
        LIMIT 20
      `;
    }

    if (!query) {
      return res.json({
        success: false,
        error: 'Unknown search type',
        searchData: extractedData
      });
    }

    const result = await withDbContext({ personId }, async (tx) => {
      return tx.query(query, [`%${searchTerm}%`]);
    });

    const rows = result.rows as any[];
    res.json({
      success: true,
      intent: 'SEARCH',
      searchType: searchType || 'people',
      searchTerm,
      data: rows,
      rowCount: rows.length,
      explanation: `Found ${rows.length} result(s) for "${searchTerm}"`
    });

  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/ai/predictive-insights
 * Generate predictive insights about burnout risk and deadline risk
 */
export async function getPredictiveInsights(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const personId = getPersonIdFromRequest(req);
    const insights: any[] = [];

    const result = await withDbContext({ personId }, async (tx) => {
      // Check for burnout risk (allocation > 90%)
      const burnoutRiskQuery = `
        SELECT 
          p.id,
          p.first_name,
          p.last_name,
          COALESCE(SUM(pa.allocation_pct), 0) as total_allocation,
          COUNT(DISTINCT pa.project_id) as active_projects,
          STRING_AGG(pr.name, ', ') as projects
        FROM persons p
        LEFT JOIN project_assignments pa ON p.id = pa.person_id 
          AND pa.end_date IS NULL 
          AND CURRENT_DATE >= pa.start_date
        LEFT JOIN projects pr ON pa.project_id = pr.id
        WHERE p.status = 'Active'
        GROUP BY p.id, p.first_name, p.last_name
        HAVING COALESCE(SUM(pa.allocation_pct), 0) > 90
        ORDER BY total_allocation DESC
      `;

      const burnoutResult = await tx.query(burnoutRiskQuery);

      // Convert to insights
      burnoutResult.rows.forEach((row: any) => {
        insights.push({
          type: 'BURNOUT_RISK',
          targetName: `${row.first_name} ${row.last_name}`,
          riskLevel: row.total_allocation > 100 ? 'CRITICAL' : 'HIGH',
          reason: `${row.first_name} is allocated ${row.total_allocation}% across ${row.active_projects} project(s)`,
          suggestion: 'Consider reallocating tasks or reducing allocation to prevent burnout',
          projects: row.projects
        });
      });

      // Check for deadline risk (projects < 50% complete but > 70% time spent)
      const deadlineRiskQuery = `
        SELECT 
          p.id,
          p.name,
          p.start_date,
          p.end_date,
          COUNT(DISTINCT m.id) as total_milestones,
          COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END) as completed_milestones,
          ROUND(100.0 * COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END) / 
            NULLIF(COUNT(DISTINCT m.id), 0)) as completion_pct,
          ROUND(100.0 * (CURRENT_DATE - p.start_date)::numeric / 
            NULLIF((p.end_date - p.start_date)::numeric, 0)) as time_elapsed_pct
        FROM projects p
        LEFT JOIN milestones m ON p.id = m.project_id
        WHERE p.status IN ('Active', 'On Hold')
          AND p.end_date > CURRENT_DATE
        GROUP BY p.id, p.name, p.start_date, p.end_date
        HAVING ROUND(100.0 * COUNT(DISTINCT CASE WHEN m.status = 'Completed' THEN m.id END) / 
          NULLIF(COUNT(DISTINCT m.id), 0)) < 50
          AND ROUND(100.0 * (CURRENT_DATE - p.start_date)::numeric / 
            NULLIF((p.end_date - p.start_date)::numeric, 0)) > 70
        ORDER BY time_elapsed_pct DESC
      `;

      const deadlineResult = await tx.query(deadlineRiskQuery);

      deadlineResult.rows.forEach((row: any) => {
        insights.push({
          type: 'DEADLINE_RISK',
          targetName: row.name,
          riskLevel: row.time_elapsed_pct > 80 ? 'CRITICAL' : 'HIGH',
          reason: `Project is ${row.completion_pct}% complete but ${row.time_elapsed_pct}% of time has elapsed`,
          suggestion: 'Accelerate milestone completion or negotiate deadline extension',
          metrics: {
            completionPct: row.completion_pct,
            timeElapsedPct: row.time_elapsed_pct,
            totalMilestones: row.total_milestones,
            completedMilestones: row.completed_milestones
          }
        });
      });

      return insights;
    });

    const insightsArray = result as any[];
    res.json({
      success: true,
      data: insightsArray,
      insightCount: insightsArray.length,
      riskSummary: {
        burnoutRisks: insightsArray.filter((i: any) => i.type === 'BURNOUT_RISK').length,
        deadlineRisks: insightsArray.filter((i: any) => i.type === 'DEADLINE_RISK').length,
        criticalCount: insightsArray.filter((i: any) => i.riskLevel === 'CRITICAL').length
      }
    });

  } catch (err) {
    next(err);
  }
}
