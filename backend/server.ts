import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import connectDB, { disconnectDB } from './config/db.js';
import swaggerUi from 'swagger-ui-express';
import {swaggerSpec} from './config/swagger.js';
import {
  startMonthlySummaryJob,
  stopMonthlySummaryJob,
} from './jobs/monthlySummary.job.js';
import { startScheduledJobs, stopScheduledJobs } from './jobs/recurring.job.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import adminRoutes from './routes/admin.routes.js';
import aiRoutes from './routes/ai.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import authRoutes from './routes/auth.routes.js';
import budgetRoutes from './routes/budget.routes.js';
import categoryRoutes from './routes/category.routes.js';
import recurringRoutes from './routes/recurring.routes.js';
import transactionRoutes from './routes/transaction.routes.js';
import userRoutes from './routes/user.routes.js';
import { closeSocketServer, initSocketServer } from './sockets/index.js';
import { ensureDefaultCategories } from './utils/seedCategories.js';

const localEnvPath = fileURLToPath(new URL('./.env', import.meta.url));
const parentEnvPath = fileURLToPath(new URL('../.env', import.meta.url));
dotenv.config({ path: fs.existsSync(localEnvPath) ? localEnvPath : parentEnvPath });

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.get('/', (_req: Request, res: Response) => {
  res.send('Hello from server');
});

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Health check
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Server and database status
 */

app.get('/health', (_req: Request, res: Response) => {
  const dbStateMap: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.status(200).json({
    success: true,
    status: 'ok',
    environment: process.env.NODE_ENV || 'development',
    database: dbStateMap[mongoose.connection.readyState] || 'unknown',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const httpServer = http.createServer(app);
initSocketServer(httpServer);

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    await ensureDefaultCategories();
    startScheduledJobs();
    startMonthlySummaryJob();

    httpServer.listen(PORT, () => {
      console.log(`Server is running on localhost:${PORT}`);
    });

    const shutdown = async (signal: string) => {
      console.log(`${signal} received. Shutting down gracefully...`);
      stopScheduledJobs();
      stopMonthlySummaryJob();
      await closeSocketServer();
      httpServer.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Failed to start server:', message);
    process.exit(1);
  }
};

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  startServer();
}

export { app, httpServer, startServer };



