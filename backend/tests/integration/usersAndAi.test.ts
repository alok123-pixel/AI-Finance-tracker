import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import AIConversation from '../../models/AIConversation.model.js';
import AIUsageLog from '../../models/AIUsageLog.model.js';
import SystemConfig from '../../models/SystemConfig.model.js';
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

describe('User Profile, Avatar Upload, Announcements & AI Endpoints', () => {
  it('updates profile, uploads & removes avatar image, and changes password', async () => {
    const { accessToken } = await createVerifiedAccount({
      email: 'profile@example.com',
      password: 'OldPassword1!',
    });

    const patchRes = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Updated Name',
        currency: 'INR',
        notificationPrefs: { emailBudgetAlerts: false },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.name).toBe('Updated Name');
    expect(patchRes.body.data.user.currency).toBe('INR');
    expect(patchRes.body.data.user.notificationPrefs.emailBudgetAlerts).toBe(
      false
    );

    // Upload a tiny valid PNG header buffer
    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploadRes = await request(app)
      .post('/api/users/me/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('avatar', fakePng, { filename: 'avatar.png', contentType: 'image/png' });
    expect(uploadRes.status).toBe(200);
    const avatarUrl = uploadRes.body.data.user.avatarUrl as string;
    expect(avatarUrl).toMatch(/^\/uploads\/avatars\/.+\.png$/);

    // Confirm file exists on disk, then remove it via DELETE endpoint
    const diskPath = path.resolve(
      process.cwd(),
      'uploads',
      'avatars',
      path.basename(avatarUrl)
    );
    await expect(fs.stat(diskPath)).resolves.toBeDefined();

    const removeRes = await request(app)
      .delete('/api/users/me/avatar')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(removeRes.status).toBe(200);
    expect(removeRes.body.data.user.avatarUrl).toBeUndefined();
    await expect(fs.stat(diskPath)).rejects.toThrow();

    // Change password and verify new password logs in
    const pwdRes = await request(app)
      .patch('/api/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'OldPassword1!',
        newPassword: 'NewPassword2!',
      });
    expect(pwdRes.status).toBe(200);

    const relogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'profile@example.com', password: 'NewPassword2!' });
    expect(relogin.status).toBe(200);
  });

  it('persists admin announcements and filters them by user role', async () => {
    const user = await createVerifiedAccount({
      email: 'reader@example.com',
      role: 'user',
    });
    const admin = await createVerifiedAccount({
      email: 'broadcaster@example.com',
      role: 'admin',
    });

    await request(app)
      .post('/api/admin/announcements')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        title: 'User Notice',
        message: 'Visible to standard users.',
        targetRole: 'user',
        sendRealtime: true,
        sendEmail: false,
      })
      .expect(200);

    await request(app)
      .post('/api/admin/announcements')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        title: 'Admin Only Notice',
        message: 'Internal admin operations note.',
        targetRole: 'admin',
        sendRealtime: true,
        sendEmail: false,
      })
      .expect(200);

    const userFeed = await request(app)
      .get('/api/users/announcements')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(userFeed.status).toBe(200);
    expect(userFeed.body.data.announcements).toHaveLength(1);
    expect(userFeed.body.data.announcements[0].title).toBe('User Notice');
  });

  it('enforces AI usage quotas, kill-switch, and conversation isolation', async () => {
    const userA = await createVerifiedAccount({ email: 'aia@example.com' });
    const userB = await createVerifiedAccount({ email: 'aib@example.com' });

    // Seed a conversation owned by User A
    const conv = await AIConversation.create({
      userId: userA.user._id,
      title: 'Savings Advice',
      messages: [
        { role: 'user', content: 'How am I doing?' },
        { role: 'assistant', content: 'You saved 40% this month.' },
      ],
    });

    const listA = await request(app)
      .get('/api/ai/conversations')
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data.conversations).toHaveLength(1);

    // User B cannot read or delete User A's conversation
    await request(app)
      .get(`/api/ai/conversations/${conv._id}`)
      .set('Authorization', `Bearer ${userB.accessToken}`)
      .expect(404);

    await request(app)
      .delete(`/api/ai/conversations/${conv._id}`)
      .set('Authorization', `Bearer ${userB.accessToken}`)
      .expect(404);

    // Quota enforcement (429 when daily request limit reached)
    await SystemConfig.create({
      key: 'platform_settings',
      aiEnabled: true,
      aiDailyRequestLimit: 2,
      aiDailyTokenLimit: 50000,
    });
    await AIUsageLog.create([
      {
        userId: userA.user._id,
        feature: 'chat_qa',
        promptVersion: 'v1',
        model: 'gemini-3-flash-preview',
        totalTokens: 100,
        status: 'success',
      },
      {
        userId: userA.user._id,
        feature: 'chat_qa',
        promptVersion: 'v1',
        model: 'gemini-3-flash-preview',
        totalTokens: 150,
        status: 'success',
      },
    ]);

    const usageRes = await request(app)
      .get('/api/ai/usage')
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data.usedToday.requests).toBe(2);

    const quotaBlocked = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ message: 'Hello?' });
    expect(quotaBlocked.status).toBe(429);

    // Global AI kill-switch (503)
    await SystemConfig.updateOne(
      { key: 'platform_settings' },
      { $set: { aiEnabled: false } }
    );
    const killSwitchRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ message: 'Hello?' });
    expect(killSwitchRes.status).toBe(503);

    // User A can delete own conversation
    await request(app)
      .delete(`/api/ai/conversations/${conv._id}`)
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .expect(200);
  });
});
