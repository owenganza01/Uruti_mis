import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { v4 as uuidv4 } from 'uuid';
import { logger } from './utils/logger.js';
import { globalErrorHandler } from './middlewares/error.middleware.js';
import { AppError } from './utils/AppError.js';
import { apiLimiter } from './middlewares/rateLimit.js';

// Import Routes
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import peopleRoutes from './modules/people/people.routes.js';
import timeLogRoutes from './routes/timeLogs.routes.js';
import projectRoutes from './modules/projects/projects.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import assignmentRoutes from './modules/assignments/assignments.routes.js';
import documentsRoutes from './modules/documents/documents.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import notificationRoutes from './modules/notifications/notifications.routes.js';
import messagesRoutes from './modules/messages/messages.routes.js';
import chatGroupsRoutes from './modules/chatGroups/chatGroups.routes.js';
import reportsRoutes from './modules/reports/reports.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import { getSystemHealth } from './modules/admin/health.controller.js';
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.js";


const app = express();

// 1) Global Middleware
app.use(helmet());

// Request Logging - Add early in the chain for complete request/response tracking
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => (req.headers['x-request-id'] as string) || uuidv4(),
    customLogLevel: (req, res, err) => {
      if (res.statusCode >= 500 || err) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info'; // Log successful requests instead of silent
    },
    // Reduce noise: don't log successful requests, OPTIONS, and health checks
    autoLogging: {
      ignore: (req) => req.url === '/api/v1/health' || req.method === 'OPTIONS' || (req.url?.startsWith('/api/v1') && !req.url.includes('error')),
    },
  })
);

app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5174', 'http://localhost:5175', 'http://127.0.0.1:5175'],
  credentials: true
}));

// Apply General Rate Limiter to all API routes
app.use('/api', apiLimiter);

app.use(express.json());
app.use(cookieParser());

// 2) Public Routes (No Auth Required)
// Health Check - For load balancer probes (ALB, K8s)
app.get('/api/v1/health', getSystemHealth);

// 3) Protected Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/persons', peopleRoutes);
app.use('/api/v1/time-logs', timeLogRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/assignments', assignmentRoutes);
app.use('/api/v1/documents', documentsRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/messages', messagesRoutes);
app.use('/api/v1/chat-groups', chatGroupsRoutes);
app.use('/api/v1/reports', reportsRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// Explicitly expose raw JSON swagger spec for frontend codegen
app.get("/api/docs.json", (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// 4) Handle Unhandled Routes
app.all('*', (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// 5) Global Error Handler
app.use(globalErrorHandler);

export default app;