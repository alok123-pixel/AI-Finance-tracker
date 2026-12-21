import swaggerJSDoc from 'swagger-jsdoc';
import { swaggerPaths } from './swagger.paths.js';

const isTypeScriptRuntime = import.meta.url.endsWith('.ts');
const port = process.env.PORT || 5000;

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'AI Finance Tracker API',
      version: '1.0.0',
      description:
        'REST API for authentication, transactions, budgets, analytics, AI insights, and admin governance.',
    },
    servers: [
      {
        url: `http://localhost:${port}`,
        description: 'Local development server',
      },
    ],
    tags: [
      { name: 'System', description: 'Server & database health checks' },
      { name: 'Auth', description: 'Registration, verification, login, tokens & password reset' },
      { name: 'Users', description: 'User profile & notification preferences' },
      { name: 'Categories', description: 'Default & personal income/expense categories' },
      { name: 'Transactions', description: 'Transaction CRUD, filtering, CSV import & CSV/PDF export' },
      { name: 'Recurring', description: 'Idempotent recurring transaction rules' },
      { name: 'Budgets', description: 'Monthly budgets & threshold tracking' },
      { name: 'Analytics', description: 'Summaries, distributions, trends & monthly emails' },
      { name: 'AI Assistant', description: 'Categorization, insights, anomalies & streaming Q&A' },
      { name: 'Admin', description: 'User management, platform categories, logs, config & announcements' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    paths: swaggerPaths,
  },
  apis: isTypeScriptRuntime
    ? ['./routes/*.ts', './server.ts']
    : ['./dist/routes/*.js', './dist/server.js'],
};

export const swaggerSpec = swaggerJSDoc(options);
