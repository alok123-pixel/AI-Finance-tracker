import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import connectDB, { disconnectDB } from '../config/db.js';
import User from '../models/User.model.js';
import { hashPassword } from '../utils/password.js';

const localEnvPath = fileURLToPath(new URL('../.env', import.meta.url));
dotenv.config({ path: fs.existsSync(localEnvPath) ? localEnvPath : undefined });

export const CYPRESS_USER_EMAIL = 'cypress.user@fintrack.test';
export const CYPRESS_USER_PASSWORD = 'CypressTest@123';
export const CYPRESS_ADMIN_EMAIL = 'cypress.admin@fintrack.test';
export const CYPRESS_ADMIN_PASSWORD = 'CypressAdmin@123';

async function upsertAccount(params: {
  email: string;
  password: string;
  name: string;
  role: 'user' | 'admin';
}) {
  const passwordHash = await hashPassword(params.password);
  const existing = await User.findOne({ email: params.email });

  if (existing) {
    existing.name = params.name;
    existing.passwordHash = passwordHash;
    existing.role = params.role;
    existing.status = 'active';
    existing.isEmailVerified = true;
    await existing.save();
    console.log(`Updated ${params.role}: ${params.email}`);
    return;
  }

  await User.create({
    name: params.name,
    email: params.email,
    passwordHash,
    role: params.role,
    status: 'active',
    isEmailVerified: true,
    currency: 'INR',
  });
  console.log(`Created ${params.role}: ${params.email}`);
}

async function run() {
  await connectDB();
  await upsertAccount({
    email: CYPRESS_USER_EMAIL,
    password: CYPRESS_USER_PASSWORD,
    name: 'Cypress Test User',
    role: 'user',
  });
  await upsertAccount({
    email: CYPRESS_ADMIN_EMAIL,
    password: CYPRESS_ADMIN_PASSWORD,
    name: 'Cypress Test Admin',
    role: 'admin',
  });
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Failed to seed Cypress users:', err.message);
  await disconnectDB();
  process.exit(1);
});
