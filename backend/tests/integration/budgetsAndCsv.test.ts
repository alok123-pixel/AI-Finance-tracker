import request from 'supertest';
import BudgetAlertLog from '../../models/BudgetAlertLog.model.js';
import Category from '../../models/Category.model.js';
import { app } from '../../server.js';
import {
  clearTestDB,
  createVerifiedAccount,
  setupTestDB,
  teardownTestDB,
} from './setup.js';

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Budgets, Threshold Alerts, CSV Import & Admin RBAC', () => {
  it('computes budget progress and triggers deduplicated 80% and 100% alerts', async () => {
    const { user, accessToken } = await createVerifiedAccount({
      email: 'budget@example.com',
    });

    const expenseCat = await Category.findOne({ type: 'expense', isSystem: true });
    expect(expenseCat).toBeTruthy();

    const budgetRes = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        categoryId: String(expenseCat!._id),
        month: 12,
        year: 2026,
        limitAmount: 100,
        alertThresholds: [80, 100],
      });
    expect(budgetRes.status).toBe(201);

    // Expense 1: $85 -> crosses 80% threshold once
    const tx1 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'expense',
        amount: 85,
        categoryId: String(expenseCat!._id),
        description: 'Groceries run',
        date: '2026-12-10',
      });
    expect(tx1.status).toBe(201);
    expect(tx1.body.data.triggeredAlerts).toHaveLength(1);
    expect(tx1.body.data.triggeredAlerts[0].threshold).toBe(80);

    // Expense 2: $5 (total $90) -> still < 100%, must NOT duplicate 80% alert
    const tx2 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'expense',
        amount: 5,
        categoryId: String(expenseCat!._id),
        description: 'Snack',
        date: '2026-12-11',
      });
    expect(tx2.status).toBe(201);
    expect(tx2.body.data.triggeredAlerts).toHaveLength(0);

    // Expense 3: $15 (total $105) -> crosses 100% threshold
    const tx3 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'expense',
        amount: 15,
        categoryId: String(expenseCat!._id),
        description: 'Dinner',
        date: '2026-12-12',
      });
    expect(tx3.status).toBe(201);
    expect(tx3.body.data.triggeredAlerts).toHaveLength(1);
    expect(tx3.body.data.triggeredAlerts[0].threshold).toBe(100);

    const listRes = await request(app)
      .get('/api/budgets?month=12&year=2026')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.budgets[0].spentAmount).toBe(105);
    expect(listRes.body.data.budgets[0].status).toBe('exceeded');

    const alertCount = await BudgetAlertLog.countDocuments({ userId: user._id });
    expect(alertCount).toBe(2);
  });

  it('imports valid CSV rows and reports row-level validation errors', async () => {
    const { accessToken } = await createVerifiedAccount({
      email: 'csv@example.com',
    });

    const expenseCat = await Category.findOne({ type: 'expense', isSystem: true });
    const incomeCat = await Category.findOne({ type: 'income', isSystem: true });

    const csvContent = [
      'type,amount,category,description,date,paymentMethod,notes',
      `expense,25.50,${expenseCat!.name},Lunch,2026-12-15,card,Valid row`,
      `expense,-10,${expenseCat!.name},Negative amount,2026-12-16,card,Invalid row`,
      `income,1500,${incomeCat!.name},Freelance,2026-12-17,bank_transfer,Valid income`,
    ].join('\n');

    const importRes = await request(app)
      .post('/api/transactions/import/csv')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', Buffer.from(csvContent, 'utf-8'), 'sample.csv');

    expect(importRes.status).toBe(201);
    expect(importRes.body.data.totalRows).toBe(3);
    expect(importRes.body.data.importedCount).toBe(2);
    expect(importRes.body.data.skippedCount).toBe(1);
    expect(importRes.body.data.errors).toHaveLength(1);
    expect(importRes.body.data.errors[0].row).toBe(3);
  });

  it('enforces Admin RBAC and 503 Maintenance Mode for non-admin users', async () => {
    const regular = await createVerifiedAccount({
      email: 'member@example.com',
      role: 'user',
    });
    const admin = await createVerifiedAccount({
      email: 'gov@example.com',
      role: 'admin',
    });

    // Regular user blocked from admin routes (403)
    const userOnAdmin = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${regular.accessToken}`);
    expect(userOnAdmin.status).toBe(403);

    // Admin enables maintenanceMode
    const enableMaint = await request(app)
      .patch('/api/admin/config')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ maintenanceMode: true });
    expect(enableMaint.status).toBe(200);
    expect(enableMaint.body.data.config.maintenanceMode).toBe(true);

    // Standard user gets 503 during maintenance
    const blockedUserReq = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${regular.accessToken}`);
    expect(blockedUserReq.status).toBe(503);

    // Admin remains unblocked
    const adminAnalytics = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(adminAnalytics.status).toBe(200);
  });
});
