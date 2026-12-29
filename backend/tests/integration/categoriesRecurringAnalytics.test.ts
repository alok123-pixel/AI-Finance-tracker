import request from 'supertest';
import Category from '../../models/Category.model.js';
import Transaction from '../../models/Transaction.model.js';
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

describe('Categories, Recurring Idempotency, Analytics & Exports', () => {
  it('supports custom category CRUD and protects system categories', async () => {
    const { accessToken } = await createVerifiedAccount({
      email: 'cat@example.com',
    });

    const listRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.categories.length).toBeGreaterThan(0);

    const sysCat = listRes.body.data.categories.find(
      (c: { isSystem: boolean }) => c.isSystem
    );
    expect(sysCat).toBeTruthy();

    // System categories cannot be edited (403)
    const patchSys = await request(app)
      .patch(`/api/categories/${sysCat._id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Hacked Name' });
    expect(patchSys.status).toBe(403);

    // Create custom expense category
    const createRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Pet Care', type: 'expense', color: '#0d9488' });
    expect(createRes.status).toBe(201);
    const customId = createRes.body.data.category._id as string;

    // Duplicate name of same type returns 409
    const dupRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'pet care', type: 'expense' });
    expect(dupRes.status).toBe(409);

    // Update & delete unused custom category
    const updateRes = await request(app)
      .patch(`/api/categories/${customId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Pets & Vet' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.category.name).toBe('Pets & Vet');

    const delRes = await request(app)
      .delete(`/api/categories/${customId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(delRes.status).toBe(200);
  });

  it('executes due recurring rules idempotently without duplicate transactions', async () => {
    const { user, accessToken } = await createVerifiedAccount({
      email: 'rec@example.com',
    });

    const expenseCat = await Category.findOne({ type: 'expense', isSystem: true });
    expect(expenseCat).toBeTruthy();

    // Create a monthly rule starting today so it is immediately due
    const todayIso = new Date().toISOString().slice(0, 10);
    const createRule = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'expense',
        amount: 99,
        categoryId: String(expenseCat!._id),
        description: 'Cloud Hosting',
        frequency: 'monthly',
        startDate: todayIso,
      });
    expect(createRule.status).toBe(201);
    const ruleId = createRule.body.data.rule._id as string;

    // First run-due creates 1 transaction
    const firstRun = await request(app)
      .post('/api/recurring/run-due')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(firstRun.status).toBe(200);
    expect(firstRun.body.data.createdTransactions).toBe(1);

    // Second immediate run-due creates 0 transactions (idempotent)
    const secondRun = await request(app)
      .post('/api/recurring/run-due')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(secondRun.status).toBe(200);
    expect(secondRun.body.data.createdTransactions).toBe(0);

    const txCount = await Transaction.countDocuments({
      userId: user._id,
      source: 'recurring',
    });
    expect(txCount).toBe(1);

    // Deactivate & delete rule
    const patchRule = await request(app)
      .patch(`/api/recurring/${ruleId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ isActive: false });
    expect(patchRule.status).toBe(200);
    expect(patchRule.body.data.rule.isActive).toBe(false);

    const delRule = await request(app)
      .delete(`/api/recurring/${ruleId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(delRule.status).toBe(200);
  });

  it('computes analytics overview, category distribution, trends, and CSV/PDF exports', async () => {
    const { accessToken } = await createVerifiedAccount({
      email: 'analytics@example.com',
    });

    const incomeCat = await Category.findOne({ type: 'income', isSystem: true });
    const expenseCat = await Category.findOne({ type: 'expense', isSystem: true });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'income',
        amount: 2000,
        categoryId: String(incomeCat!._id),
        description: 'Monthly Pay',
        date: '2026-12-05',
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        type: 'expense',
        amount: 500,
        categoryId: String(expenseCat!._id),
        description: 'Monthly Rent',
        date: '2026-12-06',
      });

    const overviewRes = await request(app)
      .get('/api/analytics/overview?month=12&year=2026')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.monthlySummary.totalIncome).toBe(2000);
    expect(overviewRes.body.data.monthlySummary.totalExpense).toBe(500);
    expect(overviewRes.body.data.monthlySummary.netSavings).toBe(1500);
    expect(overviewRes.body.data.monthlySummary.savingsRate).toBe(75);

    const distRes = await request(app)
      .get('/api/analytics/distribution?month=12&year=2026&type=expense')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(distRes.status).toBe(200);
    expect(distRes.body.data.grandTotal).toBe(500);
    expect(distRes.body.data.items).toHaveLength(1);
    expect(distRes.body.data.items[0].percentage).toBe(100);

    const trendsRes = await request(app)
      .get('/api/analytics/trends?months=3')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(trendsRes.status).toBe(200);
    expect(trendsRes.body.data.trends).toHaveLength(3);

    // Export CSV & PDF
    const csvExport = await request(app)
      .get('/api/transactions/export/csv')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(csvExport.status).toBe(200);
    expect(csvExport.headers['content-type']).toContain('text/csv');
    expect(csvExport.text).toContain('Monthly Pay');

    const pdfExport = await request(app)
      .get('/api/transactions/export/pdf')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(pdfExport.status).toBe(200);
    expect(pdfExport.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfExport.body).subarray(0, 4).toString('utf-8')).toBe(
      '%PDF'
    );
  });
});
