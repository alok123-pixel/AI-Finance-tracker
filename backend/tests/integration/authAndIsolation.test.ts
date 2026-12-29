import request from 'supertest';
import Category from '../../models/Category.model.js';
import RefreshToken from '../../models/RefreshToken.model.js';
import User from '../../models/User.model.js';
import { app } from '../../server.js';
import { generateOtp, hashToken } from '../../utils/password.js';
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

describe('Auth Flows, Portal Separation & Per-User Data Isolation', () => {
  it('registers a user, blocks unverified login, verifies via OTP, and logs in', async () => {
    const email = 'alice@example.com';
    const password = 'Password123!';

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email,
      password,
      currency: 'USD',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.isEmailVerified).toBe(false);

    // Unverified login blocked with 403
    const unverifiedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email, password });
    expect(unverifiedLogin.status).toBe(403);

    // Seed deterministic OTP hash on the user record to verify OTP endpoint
    const otp = generateOtp(6);
    await User.updateOne(
      { email },
      {
        $set: {
          emailVerificationOtpHash: hashToken(otp),
          emailVerificationExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      }
    );

    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ email, otp });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.isEmailVerified).toBe(true);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email, password });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.refreshToken).toBeTruthy();
  });

  it('enforces strict separation between User and Admin login portals', async () => {
    await createVerifiedAccount({
      email: 'user@example.com',
      role: 'user',
    });
    await createVerifiedAccount({
      email: 'admin@example.com',
      role: 'admin',
    });

    // Standard user cannot log in via Admin Portal
    const userOnAdminPortal = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'user@example.com', password: 'Password123!' });
    expect(userOnAdminPortal.status).toBe(403);

    // Admin cannot log in via standard User Portal
    const adminOnUserPortal = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'Password123!' });
    expect(adminOnUserPortal.status).toBe(403);
  });

  it('rotates refresh tokens and revokes all sessions on replay reuse', async () => {
    const { user, refreshToken: token1 } = await createVerifiedAccount({
      email: 'rotate@example.com',
      role: 'user',
    });

    const rotateRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: token1 });
    expect(rotateRes.status).toBe(200);
    expect(rotateRes.body.data.refreshToken).not.toBe(token1);

    // Replaying revoked token1 triggers reuse detection and revokes active tokens
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: token1 });
    expect(replayRes.status).toBe(401);

    const activeTokens = await RefreshToken.countDocuments({
      userId: user._id,
      revokedAt: null,
    });
    expect(activeTokens).toBe(0);
  });

  it('prevents User B from reading, updating, or deleting User A transactions', async () => {
    const userA = await createVerifiedAccount({ email: 'usera@example.com' });
    const userB = await createVerifiedAccount({ email: 'userb@example.com' });

    const foodCat = await Category.findOne({ type: 'expense', isSystem: true });
    expect(foodCat).toBeTruthy();

    const createTx = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        type: 'expense',
        amount: 42.5,
        categoryId: String(foodCat!._id),
        description: 'Private lunch',
        date: '2026-12-20',
      });
    expect(createTx.status).toBe(201);
    const txId = createTx.body.data.transaction._id as string;

    // User B list sees 0 transactions
    const listB = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${userB.accessToken}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.transactions).toHaveLength(0);

    // User B cannot update or delete User A's transaction
    const patchB = await request(app)
      .patch(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.accessToken}`)
      .send({ amount: 999 });
    expect(patchB.status).toBe(404);

    const delB = await request(app)
      .delete(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.accessToken}`);
    expect(delB.status).toBe(404);
  });
});
