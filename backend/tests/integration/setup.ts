import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

// Configure isolated test environment BEFORE importing app/controllers
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_at_least_32_characters_long';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_at_least_32_characters_long';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';

import User, { type UserRole } from '../../models/User.model.js';
import { app } from '../../server.js';
import { hashPassword } from '../../utils/password.js';
import { ensureDefaultCategories } from '../../utils/seedCategories.js';

let mongoServer: MongoMemoryServer | null = null;

export async function setupTestDB(): Promise<void> {
  if (!mongoServer) {
    mongoServer = await MongoMemoryServer.create();
  }
  const uri = mongoServer.getUri();
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri, { dbName: 'ai_finance_test' });
  }
  await ensureDefaultCategories();
}

export async function clearTestDB(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key]!.deleteMany({});
  }
  await ensureDefaultCategories();
}

export async function teardownTestDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function createVerifiedAccount({
  name = 'Test User',
  email,
  password = 'Password123!',
  role = 'user',
}: {
  name?: string;
  email: string;
  password?: string;
  role?: UserRole;
}) {
  const passwordHash = await hashPassword(password);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    status: 'active',
    isEmailVerified: true,
    currency: 'USD',
  });

  const loginPath = role === 'admin' ? '/api/auth/admin/login' : '/api/auth/login';
  const res = await request(app).post(loginPath).send({ email, password });

  if (res.status !== 200) {
    throw new Error(
      `Failed to log in test ${role} (${email}): ${res.status} ${JSON.stringify(res.body)}`
    );
  }

  return {
    user,
    accessToken: res.body.data.accessToken as string,
    refreshToken: res.body.data.refreshToken as string,
  };
}
