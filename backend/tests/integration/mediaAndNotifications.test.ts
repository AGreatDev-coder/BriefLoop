import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app, resetTestDatabase } from './helpers.js';

describe('Media Uploads, Signed URLs, Notifications & Local Import Integration Tests', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await fs.rm(path.resolve('./uploads_test'), { recursive: true, force: true }).catch(() => undefined);
  });

  it('uploads private project media, enforces authorization, serves signed URLs, and delivers notifications', async () => {
    const b1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Media Builder',
      email: 'mb@test.com',
      password: 'password123',
      role: 'builder',
    });
    const b2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Stranger Builder',
      email: 'sb@test.com',
      password: 'password123',
      role: 'builder',
    });

    const tokB1 = b1.body.data.accessToken;
    const tokB2 = b2.body.data.accessToken;

    const proj = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokB1}`)
      .send({
        title: 'Media Project',
        client_name: 'Client M',
        raw_message: 'Need a 3 page site with screenshots.',
      });
    const projectId = proj.body.data.project.id;

    // Upload a PNG image as project attachment
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const uploadRes = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${tokB1}`)
      .field('scope', 'PROJECT_ATTACHMENT')
      .field('projectId', projectId)
      .attach('file', pngBytes, { filename: 'proof.png', contentType: 'image/png' });

    expect(uploadRes.status).toBe(201);
    const mediaId = uploadRes.body.data.id;
    const signedUrl = uploadRes.body.data.url as string;

    // Stranger cannot obtain signed URL or download without valid signature
    const strangerUrl = await request(app)
      .get(`/api/v1/media/${mediaId}/url`)
      .set('Authorization', `Bearer ${tokB2}`);
    expect(strangerUrl.status).toBe(403);

    const strangerFile = await request(app)
      .get(`/api/v1/media/${mediaId}/file`)
      .set('Authorization', `Bearer ${tokB2}`);
    expect(strangerFile.status).toBe(403);

    // Owner or signed URL holder can download
    const urlPath = new URL(signedUrl).pathname + new URL(signedUrl).search;
    const downloadRes = await request(app).get(urlPath);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toContain('image/png');

    // Notifications read & read-all
    const notifsRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokB1}`);
    expect(notifsRes.status).toBe(200);

    const readAllRes = await request(app)
      .post('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${tokB1}`);
    expect(readAllRes.status).toBe(200);

    // Local import utility preserves projects without overwriting
    const importRes = await request(app)
      .post('/api/v1/migration/import-local')
      .set('Authorization', `Bearer ${tokB1}`)
      .send({
        bundles: [
          {
            project: {
              id: '11111111-1111-4111-8111-111111111111',
              title: 'Imported Local Project',
              client_name: 'Local Client',
              project_type: 'website',
              status: 'active',
              raw_message: 'Imported brief',
              clarity_score: 70,
              deadline_iso: '2027-02-01',
            },
            requirements: [],
            milestones: [],
            daily_updates: [],
            messages: [],
          },
        ],
      });
    expect(importRes.status).toBe(200);
    expect(importRes.body.data.importedProjects).toBe(1);

    // Re-importing same ID skips instead of overwriting
    const importAgain = await request(app)
      .post('/api/v1/migration/import-local')
      .set('Authorization', `Bearer ${tokB1}`)
      .send({
        bundles: [
          {
            project: {
              id: '11111111-1111-4111-8111-111111111111',
              title: 'Overwrite Attempt',
              client_name: 'Local Client',
              project_type: 'website',
              status: 'active',
              raw_message: 'Imported brief',
              clarity_score: 70,
              deadline_iso: '2027-02-01',
            },
          },
        ],
      });
    expect(importAgain.body.data.skippedProjects).toBe(1);
  });
});
