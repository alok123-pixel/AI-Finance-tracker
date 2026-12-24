const bearerSecurity = [{ bearerAuth: [] }];

const objectIdParam = {
  in: 'path',
  name: 'id',
  required: true,
  schema: { type: 'string', example: '675f1a2b3c4d5e6f7a8b9c0d' },
};

const transactionFilterParams = [
  {
    in: 'query',
    name: 'type',
    schema: { type: 'string', enum: ['income', 'expense'] },
  },
  { in: 'query', name: 'categoryId', schema: { type: 'string' } },
  {
    in: 'query',
    name: 'paymentMethod',
    schema: {
      type: 'string',
      enum: ['cash', 'card', 'bank_transfer', 'upi', 'wallet', 'other'],
    },
  },
  {
    in: 'query',
    name: 'startDate',
    schema: { type: 'string', example: '2026-12-01' },
  },
  {
    in: 'query',
    name: 'endDate',
    schema: { type: 'string', example: '2026-12-31' },
  },
  { in: 'query', name: 'minAmount', schema: { type: 'number', example: 10 } },
  { in: 'query', name: 'maxAmount', schema: { type: 'number', example: 5000 } },
  { in: 'query', name: 'search', schema: { type: 'string', example: 'coffee' } },
  {
    in: 'query',
    name: 'sortBy',
    schema: { type: 'string', enum: ['date', 'amount', 'createdAt'], default: 'date' },
  },
  {
    in: 'query',
    name: 'sortOrder',
    schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' },
  },
  { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
  { in: 'query', name: 'limit', schema: { type: 'integer', default: 20 } },
];

function jsonBody(schema: Record<string, unknown>) {
  return {
    required: true,
    content: {
      'application/json': { schema },
    },
  };
}

export const swaggerPaths: Record<string, unknown> = {
  '/': {
    get: {
      tags: ['System'],
      summary: 'Root server greeting',
      responses: { 200: { description: 'Server is reachable' } },
    },
  },
  '/health': {
    get: {
      tags: ['System'],
      summary: 'Server & MongoDB health check',
      responses: { 200: { description: 'Server and database status' } },
    },
  },

  // ================= AUTH =================
  '/api/auth/register': {
    post: {
      tags: ['Auth'],
      summary: 'Register a new user account (US-01, US-27)',
      requestBody: jsonBody({
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', example: 'John Doe' },
          email: { type: 'string', format: 'email', example: 'john@example.com' },
          password: { type: 'string', example: 'Password123' },
          currency: { type: 'string', example: 'USD' },
        },
      }),
      responses: {
        201: { description: 'User registered and verification email triggered' },
        409: { description: 'Email already registered' },
      },
    },
  },
  '/api/auth/verify-email': {
    post: {
      tags: ['Auth'],
      summary: 'Verify email via 6-digit OTP or verification token (US-02)',
      requestBody: jsonBody({
        type: 'object',
        properties: {
          email: { type: 'string', format: 'email', example: 'john@example.com' },
          otp: { type: 'string', example: '123456' },
          token: { type: 'string' },
        },
      }),
      responses: {
        200: { description: 'Email verified successfully' },
        400: { description: 'Invalid or expired OTP/token' },
      },
    },
    get: {
      tags: ['Auth'],
      summary: 'Verify email via clickable query token link (US-02)',
      parameters: [
        {
          in: 'query',
          name: 'token',
          required: true,
          schema: { type: 'string' },
        },
      ],
      responses: {
        200: { description: 'Email verified successfully' },
        400: { description: 'Invalid or expired token' },
      },
    },
  },
  '/api/auth/resend-verification': {
    post: {
      tags: ['Auth'],
      summary: 'Resend email verification OTP and link (US-27)',
      requestBody: jsonBody({
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email', example: 'john@example.com' },
        },
      }),
      responses: { 200: { description: 'Verification challenge sent if eligible' } },
    },
  },
  '/api/auth/login': {
    post: {
      tags: ['Auth'],
      summary: 'Log in and receive JWT access + refresh tokens (US-03)',
      requestBody: jsonBody({
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'john@example.com' },
          password: { type: 'string', example: 'Password123' },
        },
      }),
      responses: {
        200: { description: 'Access and refresh tokens returned' },
        401: { description: 'Invalid credentials' },
        403: { description: 'Account unverified, restricted, or admin portal required' },
      },
    },
  },
  '/api/auth/admin/login': {
    post: {
      tags: ['Auth'],
      summary: 'Dedicated Admin Portal login (role=admin only)',
      requestBody: jsonBody({
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@example.com' },
          password: { type: 'string', example: 'Password123' },
        },
      }),
      responses: {
        200: { description: 'Admin JWT access and refresh tokens returned' },
        401: { description: 'Invalid credentials' },
        403: { description: 'Administrator privileges required' },
      },
    },
  },
  '/api/auth/refresh': {
    post: {
      tags: ['Auth'],
      summary: 'Rotate refresh token and get new access token (US-03)',
      requestBody: jsonBody({
        type: 'object',
        required: ['refreshToken'],
        properties: { refreshToken: { type: 'string' } },
      }),
      responses: {
        200: { description: 'New token pair issued' },
        401: { description: 'Invalid, expired, or reused refresh token' },
      },
    },
  },
  '/api/auth/logout': {
    post: {
      tags: ['Auth'],
      summary: 'Revoke refresh token and log out (US-03)',
      requestBody: jsonBody({
        type: 'object',
        required: ['refreshToken'],
        properties: { refreshToken: { type: 'string' } },
      }),
      responses: { 200: { description: 'Logged out successfully' } },
    },
  },
  '/api/auth/forgot-password': {
    post: {
      tags: ['Auth'],
      summary: 'Request password reset email (US-04, US-28)',
      requestBody: jsonBody({
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email', example: 'john@example.com' },
        },
      }),
      responses: { 200: { description: 'Reset email sent if account exists' } },
    },
  },
  '/api/auth/reset-password': {
    post: {
      tags: ['Auth'],
      summary: 'Reset password using email token (US-04)',
      requestBody: jsonBody({
        type: 'object',
        required: ['token', 'newPassword'],
        properties: {
          token: { type: 'string' },
          newPassword: { type: 'string', example: 'NewPassword123' },
        },
      }),
      responses: {
        200: { description: 'Password reset successful' },
        400: { description: 'Invalid or expired reset token' },
      },
    },
  },

  // ================= USERS =================
  '/api/users/me': {
    get: {
      tags: ['Users'],
      summary: 'Get authenticated user profile (US-05)',
      security: bearerSecurity,
      responses: { 200: { description: 'Current user profile' } },
    },
    patch: {
      tags: ['Users'],
      summary: 'Update user profile & notification preferences (US-05)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        properties: {
          name: { type: 'string', example: 'John Updated' },
          currency: { type: 'string', example: 'USD' },
          phone: { type: 'string', example: '+15551234567' },
          notificationPrefs: {
            type: 'object',
            properties: {
              emailBudgetAlerts: { type: 'boolean' },
              emailMonthlySummary: { type: 'boolean' },
              realtimeAlerts: { type: 'boolean' },
            },
          },
        },
      }),
      responses: { 200: { description: 'Profile updated' } },
    },
  },
  '/api/users/me/password': {
    patch: {
      tags: ['Users'],
      summary: 'Change current password (US-05)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string' },
          newPassword: { type: 'string', example: 'NewPassword456' },
        },
      }),
      responses: { 200: { description: 'Password changed and sessions revoked' } },
    },
  },
  '/api/users/announcements': {
    get: {
      tags: ['Users'],
      summary: 'List active platform announcements for authenticated user (US-31)',
      security: bearerSecurity,
      responses: { 200: { description: 'Announcements feed returned' } },
    },
  },
  '/api/users/me/avatar': {
    post: {
      tags: ['Users'],
      summary: 'Upload or replace user profile avatar (JPG/PNG/WebP, max 2MB)',
      security: bearerSecurity,
      responses: { 200: { description: 'Updated user profile with avatarUrl' } },
    },
    delete: {
      tags: ['Users'],
      summary: 'Remove user profile avatar',
      security: bearerSecurity,
      responses: { 200: { description: 'Avatar removed from user profile' } },
    },
  },

  // ================= CATEGORIES =================
  '/api/categories': {
    get: {
      tags: ['Categories'],
      summary: 'List platform default + personal custom categories (US-11)',
      security: bearerSecurity,
      parameters: [
        {
          in: 'query',
          name: 'type',
          schema: { type: 'string', enum: ['income', 'expense'] },
        },
        {
          in: 'query',
          name: 'includeInactive',
          schema: { type: 'string', enum: ['true', 'false'] },
        },
      ],
      responses: { 200: { description: 'Accessible categories returned' } },
    },
    post: {
      tags: ['Categories'],
      summary: 'Create personal custom category (US-11)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['name', 'type'],
        properties: {
          name: { type: 'string', example: 'Coffee Shops' },
          type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
          icon: { type: 'string', example: 'coffee' },
          color: { type: 'string', example: '#10b981' },
        },
      }),
      responses: {
        201: { description: 'Custom category created' },
        409: { description: 'Duplicate category name' },
      },
    },
  },
  '/api/categories/{id}': {
    patch: {
      tags: ['Categories'],
      summary: 'Update personal custom category (US-11)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      requestBody: jsonBody({
        type: 'object',
        properties: {
          name: { type: 'string' },
          icon: { type: 'string' },
          color: { type: 'string' },
          isActive: { type: 'boolean' },
        },
      }),
      responses: { 200: { description: 'Category updated' } },
    },
    delete: {
      tags: ['Categories'],
      summary: 'Delete unused personal custom category (US-11)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: {
        200: { description: 'Category deleted' },
        409: { description: 'Category in use by transactions' },
      },
    },
  },

  // ================= TRANSACTIONS =================
  '/api/transactions': {
    get: {
      tags: ['Transactions'],
      summary: 'List & filter transactions with backend totals (US-10)',
      security: bearerSecurity,
      parameters: transactionFilterParams,
      responses: { 200: { description: 'Paginated transactions and summary' } },
    },
    post: {
      tags: ['Transactions'],
      summary: 'Create income or expense transaction (US-07, US-08)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['type', 'amount', 'categoryId', 'date'],
        properties: {
          type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
          amount: { type: 'number', example: 24.5 },
          categoryId: { type: 'string', example: '675f1a2b3c4d5e6f7a8b9c0d' },
          description: { type: 'string', example: 'Lunch at cafe' },
          date: { type: 'string', format: 'date', example: '2026-12-21' },
          paymentMethod: {
            type: 'string',
            enum: ['cash', 'card', 'bank_transfer', 'upi', 'wallet', 'other'],
            example: 'card',
          },
          notes: { type: 'string', example: 'Team lunch' },
          aiSuggestedCategoryId: { type: 'string' },
        },
      }),
      responses: { 201: { description: 'Transaction created + budget alerts evaluated' } },
    },
  },
  '/api/transactions/{id}': {
    get: {
      tags: ['Transactions'],
      summary: 'Get a single transaction by ID',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: { 200: { description: 'Transaction details' } },
    },
    patch: {
      tags: ['Transactions'],
      summary: 'Update a transaction (US-09)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      requestBody: jsonBody({
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['income', 'expense'] },
          amount: { type: 'number', example: 30 },
          categoryId: { type: 'string' },
          description: { type: 'string' },
          date: { type: 'string', format: 'date' },
          paymentMethod: {
            type: 'string',
            enum: ['cash', 'card', 'bank_transfer', 'upi', 'wallet', 'other'],
          },
          notes: { type: 'string' },
        },
      }),
      responses: { 200: { description: 'Transaction updated' } },
    },
    delete: {
      tags: ['Transactions'],
      summary: 'Delete a transaction (US-09)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: { 200: { description: 'Transaction deleted' } },
    },
  },
  '/api/transactions/import/csv': {
    post: {
      tags: ['Transactions'],
      summary: 'Bulk import transactions from CSV file (US-13)',
      security: bearerSecurity,
      requestBody: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              required: ['file'],
              properties: {
                file: { type: 'string', format: 'binary' },
              },
            },
          },
        },
      },
      responses: { 201: { description: 'CSV import summary with row errors if any' } },
    },
  },
  '/api/transactions/export/csv': {
    get: {
      tags: ['Transactions'],
      summary: 'Export filtered transactions as CSV (US-14)',
      security: bearerSecurity,
      parameters: transactionFilterParams,
      responses: {
        200: {
          description: 'CSV file download',
          content: { 'text/csv': { schema: { type: 'string', format: 'binary' } } },
        },
      },
    },
  },
  '/api/transactions/export/pdf': {
    get: {
      tags: ['Transactions'],
      summary: 'Export filtered transaction statement as PDF (US-14)',
      security: bearerSecurity,
      parameters: transactionFilterParams,
      responses: {
        200: {
          description: 'PDF file download',
          content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
        },
      },
    },
  },

  // ================= RECURRING =================
  '/api/recurring': {
    get: {
      tags: ['Recurring'],
      summary: 'List recurring transaction rules (US-12)',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'isActive', schema: { type: 'string', enum: ['true', 'false'] } },
        {
          in: 'query',
          name: 'frequency',
          schema: { type: 'string', enum: ['daily', 'weekly', 'monthly', 'yearly'] },
        },
        { in: 'query', name: 'type', schema: { type: 'string', enum: ['income', 'expense'] } },
      ],
      responses: { 200: { description: 'Recurring rules list' } },
    },
    post: {
      tags: ['Recurring'],
      summary: 'Create a recurring transaction rule (US-12)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['type', 'amount', 'categoryId', 'frequency', 'startDate'],
        properties: {
          type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
          amount: { type: 'number', example: 49.99 },
          categoryId: { type: 'string' },
          description: { type: 'string', example: 'Internet Bill' },
          paymentMethod: {
            type: 'string',
            enum: ['cash', 'card', 'bank_transfer', 'upi', 'wallet', 'other'],
          },
          frequency: {
            type: 'string',
            enum: ['daily', 'weekly', 'monthly', 'yearly'],
            example: 'monthly',
          },
          startDate: { type: 'string', format: 'date', example: '2026-12-21' },
          endDate: { type: 'string', format: 'date', nullable: true },
          isActive: { type: 'boolean', default: true },
        },
      }),
      responses: { 201: { description: 'Recurring rule created' } },
    },
  },
  '/api/recurring/run-due': {
    post: {
      tags: ['Recurring'],
      summary: 'Idempotently execute due recurring rules for current user',
      security: bearerSecurity,
      responses: { 200: { description: 'Execution summary returned' } },
    },
  },
  '/api/recurring/{id}': {
    patch: {
      tags: ['Recurring'],
      summary: 'Update, pause, or resume a recurring rule (US-12)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      requestBody: jsonBody({
        type: 'object',
        properties: {
          amount: { type: 'number' },
          frequency: { type: 'string', enum: ['daily', 'weekly', 'monthly', 'yearly'] },
          isActive: { type: 'boolean' },
          description: { type: 'string' },
        },
      }),
      responses: { 200: { description: 'Recurring rule updated' } },
    },
    delete: {
      tags: ['Recurring'],
      summary: 'Delete a recurring rule (US-12)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: { 200: { description: 'Recurring rule deleted' } },
    },
  },

  // ================= BUDGETS =================
  '/api/budgets': {
    get: {
      tags: ['Budgets'],
      summary: 'List budgets with backend-computed spending progress (US-16)',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'month', schema: { type: 'integer', example: 12 } },
        { in: 'query', name: 'year', schema: { type: 'integer', example: 2026 } },
        { in: 'query', name: 'isActive', schema: { type: 'string', enum: ['true', 'false'] } },
      ],
      responses: { 200: { description: 'Budgets with spent, remaining, and threshold status' } },
    },
    post: {
      tags: ['Budgets'],
      summary: 'Create monthly budget with alert thresholds (US-15, US-17)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['month', 'year', 'limitAmount'],
        properties: {
          categoryId: { type: 'string', nullable: true },
          month: { type: 'integer', example: 12 },
          year: { type: 'integer', example: 2026 },
          limitAmount: { type: 'number', example: 500 },
          alertThresholds: {
            type: 'array',
            items: { type: 'integer' },
            example: [80, 100],
          },
          isActive: { type: 'boolean', default: true },
        },
      }),
      responses: { 201: { description: 'Budget created' } },
    },
  },
  '/api/budgets/alerts': {
    get: {
      tags: ['Budgets'],
      summary: 'List recent triggered budget threshold alerts (US-17, US-32)',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'month', schema: { type: 'integer', example: 12 } },
        { in: 'query', name: 'year', schema: { type: 'integer', example: 2026 } },
        { in: 'query', name: 'limit', schema: { type: 'integer', default: 20 } },
      ],
      responses: { 200: { description: 'Triggered budget threshold alerts history' } },
    },
  },
  '/api/budgets/{id}': {
    patch: {
      tags: ['Budgets'],
      summary: 'Update monthly budget limit or thresholds',
      security: bearerSecurity,
      parameters: [objectIdParam],
      requestBody: jsonBody({
        type: 'object',
        properties: {
          limitAmount: { type: 'number', example: 600 },
          alertThresholds: { type: 'array', items: { type: 'integer' }, example: [75, 90, 100] },
          isActive: { type: 'boolean' },
        },
      }),
      responses: { 200: { description: 'Budget updated' } },
    },
    delete: {
      tags: ['Budgets'],
      summary: 'Delete a monthly budget',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: { 200: { description: 'Budget deleted' } },
    },
  },

  // ================= ANALYTICS =================
  '/api/analytics/overview': {
    get: {
      tags: ['Analytics'],
      summary: 'Monthly & yearly financial summaries (US-18)',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'month', schema: { type: 'integer', example: 12 } },
        { in: 'query', name: 'year', schema: { type: 'integer', example: 2026 } },
      ],
      responses: { 200: { description: 'Monthly, yearly, top categories, and budget summary' } },
    },
  },
  '/api/analytics/distribution': {
    get: {
      tags: ['Analytics'],
      summary: 'Category distribution breakdown for charts (US-19)',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'type', schema: { type: 'string', enum: ['income', 'expense'], default: 'expense' } },
        { in: 'query', name: 'month', schema: { type: 'integer' } },
        { in: 'query', name: 'year', schema: { type: 'integer' } },
        { in: 'query', name: 'startDate', schema: { type: 'string' } },
        { in: 'query', name: 'endDate', schema: { type: 'string' } },
      ],
      responses: { 200: { description: 'Category totals and percentages' } },
    },
  },
  '/api/analytics/trends': {
    get: {
      tags: ['Analytics'],
      summary: 'Monthly cashflow trends & MoM comparisons (US-20)',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'months', schema: { type: 'integer', default: 6 } },
        { in: 'query', name: 'year', schema: { type: 'integer' } },
      ],
      responses: { 200: { description: 'Monthly trend series with MoM deltas' } },
    },
  },
  '/api/analytics/send-monthly-summary': {
    post: {
      tags: ['Analytics'],
      summary: 'Email monthly financial summary on demand (US-30)',
      security: bearerSecurity,
      requestBody: {
        required: false,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                month: { type: 'integer', example: 12 },
                year: { type: 'integer', example: 2026 },
              },
            },
          },
        },
      },
      responses: { 200: { description: 'Summary email attempt logged and returned' } },
    },
  },

  // ================= AI ASSISTANT =================
  '/api/ai/usage': {
    get: {
      tags: ['AI Assistant'],
      summary: 'Check daily AI request and token usage vs limits',
      security: bearerSecurity,
      responses: { 200: { description: 'Usage quotas and consumption' } },
    },
  },
  '/api/ai/suggest-category': {
    post: {
      tags: ['AI Assistant'],
      summary: 'Suggest expense category from description (US-21)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['description'],
        properties: {
          description: { type: 'string', example: 'Starbucks iced latte' },
          amount: { type: 'number', example: 6.5 },
        },
      }),
      responses: { 200: { description: 'Category suggestion requiring user confirmation' } },
    },
  },
  '/api/ai/monthly-summary': {
    post: {
      tags: ['AI Assistant'],
      summary: 'Generate AI monthly financial narrative (US-22)',
      security: bearerSecurity,
      requestBody: {
        required: false,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                month: { type: 'integer', example: 12 },
                year: { type: 'integer', example: 2026 },
              },
            },
          },
        },
      },
      responses: { 200: { description: 'Verified metrics + AI narrative + disclaimer' } },
    },
  },
  '/api/ai/budget-suggestions': {
    post: {
      tags: ['AI Assistant'],
      summary: 'Recommend category budgets from historical spending (US-24)',
      security: bearerSecurity,
      requestBody: {
        required: false,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                month: { type: 'integer', example: 12 },
                year: { type: 'integer', example: 2026 },
                lookbackMonths: { type: 'integer', default: 3 },
              },
            },
          },
        },
      },
      responses: { 200: { description: 'Budget recommendations + disclaimer' } },
    },
  },
  '/api/ai/anomalies': {
    post: {
      tags: ['AI Assistant'],
      summary: 'Detect & explain unusual spending patterns (US-25)',
      security: bearerSecurity,
      requestBody: {
        required: false,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                month: { type: 'integer', example: 12 },
                year: { type: 'integer', example: 2026 },
              },
            },
          },
        },
      },
      responses: { 200: { description: 'Statistical outliers + AI explanation' } },
    },
  },
  '/api/ai/insights': {
    post: {
      tags: ['AI Assistant'],
      summary: 'Explain spending habits & general improvement tips (US-26)',
      security: bearerSecurity,
      requestBody: {
        required: false,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                month: { type: 'integer', example: 12 },
                year: { type: 'integer', example: 2026 },
              },
            },
          },
        },
      },
      responses: { 200: { description: 'Habit summary, patterns, tips, and disclaimer' } },
    },
  },
  '/api/ai/chat': {
    post: {
      tags: ['AI Assistant'],
      summary: 'Natural-language Q&A on user data with Socket.IO streaming (US-23, US-34)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['message'],
        properties: {
          message: { type: 'string', example: 'How much did I spend on food this month?' },
          conversationId: { type: 'string' },
          streamToSocket: { type: 'boolean', default: true },
        },
      }),
      responses: { 200: { description: 'Assistant reply + conversationId + disclaimer' } },
    },
  },
  '/api/ai/conversations': {
    get: {
      tags: ['AI Assistant'],
      summary: 'List user AI conversations (US-23)',
      security: bearerSecurity,
      responses: { 200: { description: 'User conversation threads' } },
    },
  },
  '/api/ai/conversations/{id}': {
    get: {
      tags: ['AI Assistant'],
      summary: 'Get conversation messages by ID (US-23)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: { 200: { description: 'Conversation detail' } },
    },
    delete: {
      tags: ['AI Assistant'],
      summary: 'Delete an AI conversation',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: { 200: { description: 'Conversation deleted' } },
    },
  },

  // ================= ADMIN =================
  '/api/admin/users': {
    get: {
      tags: ['Admin'],
      summary: 'List registered users with filters (US-06)',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'role', schema: { type: 'string', enum: ['user', 'admin'] } },
        {
          in: 'query',
          name: 'status',
          schema: { type: 'string', enum: ['active', 'deactivated', 'restricted'] },
        },
        { in: 'query', name: 'isEmailVerified', schema: { type: 'string', enum: ['true', 'false'] } },
        { in: 'query', name: 'search', schema: { type: 'string' } },
        { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
        { in: 'query', name: 'limit', schema: { type: 'integer', default: 20 } },
      ],
      responses: { 200: { description: 'Paginated users list' } },
    },
  },
  '/api/admin/users/{id}/status': {
    patch: {
      tags: ['Admin'],
      summary: 'Activate, deactivate, or restrict a user account (US-06)',
      security: bearerSecurity,
      parameters: [objectIdParam],
      requestBody: jsonBody({
        type: 'object',
        required: ['status'],
        properties: {
          status: {
            type: 'string',
            enum: ['active', 'deactivated', 'restricted'],
            example: 'restricted',
          },
          reason: { type: 'string', example: 'Suspicious login activity' },
        },
      }),
      responses: { 200: { description: 'User status updated' } },
    },
  },
  '/api/admin/categories': {
    get: {
      tags: ['Admin'],
      summary: 'List all platform-wide categories',
      security: bearerSecurity,
      responses: { 200: { description: 'Platform categories list' } },
    },
    post: {
      tags: ['Admin'],
      summary: 'Create a platform-wide default category',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['name', 'type'],
        properties: {
          name: { type: 'string', example: 'Subscriptions' },
          type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
          icon: { type: 'string', example: 'repeat' },
          color: { type: 'string', example: '#6366f1' },
        },
      }),
      responses: { 201: { description: 'Platform category created' } },
    },
  },
  '/api/admin/categories/{id}': {
    patch: {
      tags: ['Admin'],
      summary: 'Update a platform-wide category',
      security: bearerSecurity,
      parameters: [objectIdParam],
      requestBody: jsonBody({
        type: 'object',
        properties: {
          name: { type: 'string' },
          icon: { type: 'string' },
          color: { type: 'string' },
          isActive: { type: 'boolean' },
        },
      }),
      responses: { 200: { description: 'Platform category updated' } },
    },
    delete: {
      tags: ['Admin'],
      summary: 'Delete an unused platform-wide category',
      security: bearerSecurity,
      parameters: [objectIdParam],
      responses: { 200: { description: 'Platform category deleted' } },
    },
  },
  '/api/admin/analytics': {
    get: {
      tags: ['Admin'],
      summary: 'Aggregate platform analytics without private financial details (US-35)',
      security: bearerSecurity,
      responses: { 200: { description: 'Aggregate counts and live session totals' } },
    },
  },
  '/api/admin/live-activity': {
    get: {
      tags: ['Admin'],
      summary: 'Monitor live active sessions & last-hour activity counts (US-35)',
      security: bearerSecurity,
      responses: { 200: { description: 'Aggregate live metrics' } },
    },
  },
  '/api/admin/audit-logs': {
    get: {
      tags: ['Admin'],
      summary: 'Review system audit logs',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'action', schema: { type: 'string' } },
        { in: 'query', name: 'actorRole', schema: { type: 'string', enum: ['user', 'admin', 'system'] } },
        { in: 'query', name: 'actorId', schema: { type: 'string' } },
        { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
        { in: 'query', name: 'limit', schema: { type: 'integer', default: 25 } },
      ],
      responses: { 200: { description: 'Paginated audit logs' } },
    },
  },
  '/api/admin/email-logs': {
    get: {
      tags: ['Admin'],
      summary: 'Review email delivery & failure logs',
      security: bearerSecurity,
      parameters: [
        { in: 'query', name: 'status', schema: { type: 'string', enum: ['pending', 'sent', 'failed'] } },
        { in: 'query', name: 'templateName', schema: { type: 'string' } },
        { in: 'query', name: 'to', schema: { type: 'string' } },
        { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
        { in: 'query', name: 'limit', schema: { type: 'integer', default: 25 } },
      ],
      responses: { 200: { description: 'Paginated email logs' } },
    },
  },
  '/api/admin/config': {
    get: {
      tags: ['Admin'],
      summary: 'Read system-level platform configuration',
      security: bearerSecurity,
      responses: { 200: { description: 'Platform configuration' } },
    },
    patch: {
      tags: ['Admin'],
      summary: 'Update system-level platform configuration',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        properties: {
          allowRegistrations: { type: 'boolean' },
          maintenanceMode: { type: 'boolean' },
          aiEnabled: { type: 'boolean' },
          defaultBudgetThresholds: { type: 'array', items: { type: 'integer' }, example: [80, 100] },
          aiDailyRequestLimit: { type: 'integer', example: 60 },
          aiDailyTokenLimit: { type: 'integer', example: 100000 },
        },
      }),
      responses: { 200: { description: 'Configuration updated' } },
    },
  },
  '/api/admin/announcements': {
    post: {
      tags: ['Admin'],
      summary: 'Send platform announcements via Email and/or Socket.IO (US-31)',
      security: bearerSecurity,
      requestBody: jsonBody({
        type: 'object',
        required: ['title', 'message'],
        properties: {
          title: { type: 'string', example: 'New AI Insights Released' },
          message: { type: 'string', example: 'Check out the updated monthly budget alerts.' },
          sendEmail: { type: 'boolean', default: true },
          sendRealtime: { type: 'boolean', default: true },
          targetRole: { type: 'string', enum: ['all', 'user', 'admin'], default: 'all' },
        },
      }),
      responses: { 200: { description: 'Announcement sent and logged' } },
    },
  },
};
