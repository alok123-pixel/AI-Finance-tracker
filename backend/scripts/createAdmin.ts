import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import connectDB, { disconnectDB } from '../config/db.js';
import User from '../models/User.model.js';
import { hashPassword } from '../utils/password.js';

const localEnvPath = fileURLToPath(new URL('../.env', import.meta.url));
dotenv.config({ path: fs.existsSync(localEnvPath) ? localEnvPath : undefined });

async function run() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  const password = process.argv[3] || '';
  const name = process.argv[4] || 'Platform Admin';

  if (!email) {
    console.error(
      'Usage: npx tsx scripts/createAdmin.ts <email> [password_if_new] [name]'
    );
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = 'admin';
    existing.status = 'active';
    existing.isEmailVerified = true;
    await existing.save();
    console.log(`Promoted existing user "${email}" to verified active admin.`);
  } else {
    if (password.length < 8) {
      throw new Error('Password (min 8 chars) is required when creating a new admin.');
    }
    const passwordHash = await hashPassword(password);
    await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      status: 'active',
      isEmailVerified: true,
    });
    console.log(`Created new verified admin account "${email}".`);
  }

  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Failed to create/promote admin:', err.message);
  await disconnectDB();
  process.exit(1);
});
