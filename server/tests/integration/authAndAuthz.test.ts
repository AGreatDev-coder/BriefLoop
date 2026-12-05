import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/database.js';
import { app, resetTestDatabase } from './helpers.js';

describe('Authentication, Sessions & Object-Level Authorization Integration Tests', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  it('registers builder, client, and multi-role accounts and rejects duplicate emails', async () => {
    const bRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Builder',
      email: 'Riya@Example.com',
      password: 'password123',
      role: 'builder',
    });
    expect(bRes.status).toBe(201);
    expect(bRes.body.data.session.email).toBe('riya@example.com');
    expect(bRes.body.data.session.role).toBe('builder');
    expect(bRes.body.data.accessToken).toBeTypeOf('string');
    // Never expose passwordHash
    expect(JSON.stringify(bRes.body)).not.toContain('passwordHash');

    // Duplicate case-insensitive email rejected
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Duplicate',
      email: 'riya@example.com',
      password: 'password123',
      role: 'builder',
    });
    expect(dupRes.status).toBe(409);

    // Client registration
    const cRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Karan Client',
      email: 'karan@client.com',
      password: 'password123',
      role: 'client',
    });
    expect(cRes.status).toBe(201);
    expect(cRes.body.data.session.role).toBe('client');

    // Multi-role switching on single account without creating duplicate user
    const switchRes = await request(app)
      .post('/api/v1/auth/switch-role')
      .set('Authorization', `Bearer ${bRes.body.data.accessToken}`)
      .send({ role: 'client' });
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.data.session.role).toBe('client');
    expect(switchRes.body.data.session.roles).toContain('builder');
    expect(switchRes.body.data.session.roles).toContain('client');
    expect(await prisma.user.count()).toBe(2);
  });

  it('supports login, refresh token rotation, reuse detection, logout, and email rate limiting', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Auth Tester',
      email: 'auth@test.com',
      password: 'password123',
      role: 'builder',
    });

    // Rate limit after 5 invalid logins
    for (let i = 0; i < 4; i++) {
      const bad = await request(app).post('/api/v1/auth/login').send({
        email: 'auth@test.com',
        password: 'wrongpassword',
        role: 'builder',
      });
      expect(bad.status).toBe(401);
    }

    const blocked = await request(app).post('/api/v1/auth/login').send({
      email: 'auth@test.com',
      password: 'wrongpassword',
      role: 'builder',
    });
    expect(blocked.status).toBe(429);

    // Clear lock in DB for testing valid login + refresh rotation
    await prisma.loginAttempt.deleteMany({ where: { email: 'auth@test.com' } });

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'auth@test.com',
      password: 'password123',
      role: 'builder',
    });
    expect(loginRes.status).toBe(200);
    const firstToken = loginRes.body.data.accessToken;

    // Extract first refresh cookie
    const setCookies1 = loginRes.headers['set-cookie'] as unknown as string[];
    const refreshCookie1 = setCookies1.find((c) => c.startsWith('briefloop_refresh='))!;
    expect(refreshCookie1).toBeTruthy();

    // Rotate refresh token
    const refreshRes = await agent.post('/api/v1/auth/refresh').send({});
    expect(refreshRes.status).toBe(200);
    const rotatedToken = refreshRes.body.data.accessToken;
    expect(rotatedToken).not.toBe(firstToken);

    // Replaying old refresh cookie triggers reuse detection & revokes session family
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [refreshCookie1])
      .send({});
    expect(replayRes.status).toBe(401);

    // Even the rotated access token should now fail because family was revoked
    const meAfterReuse = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${rotatedToken}`);
    expect(meAfterReuse.status).toBe(401);

    // Fresh login & logout revokes session
    const login2 = await request(app).post('/api/v1/auth/login').send({
      email: 'auth@test.com',
      password: 'password123',
      role: 'builder',
    });
    const tok2 = login2.body.data.accessToken;
    await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${tok2}`);
    const afterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tok2}`);
    expect(afterLogout.status).toBe(401);
  });

  it('enforces object-level authorization across builders, clients, projects, and invitations', async () => {
    const b1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Builder One',
      email: 'b1@test.com',
      password: 'password123',
      role: 'builder',
    });
    const b2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Builder Two',
      email: 'b2@test.com',
      password: 'password123',
      role: 'builder',
    });
    const c1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Client One',
      email: 'c1@test.com',
      password: 'password123',
      role: 'client',
    });

    const tokB1 = b1.body.data.accessToken;
    const tokB2 = b2.body.data.accessToken;
    const tokC1 = c1.body.data.accessToken;

    // Builder 1 creates a project
    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokB1}`)
      .send({
        title: 'Secret Storefront',
        client_name: 'Client X',
        raw_message: 'Build a 4-page clothing store with WhatsApp order button by May 25.',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project.id;

    // Builder 2 cannot read or modify Builder 1's project
    const b2Read = await request(app)
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokB2}`);
    expect(b2Read.status).toBe(403);

    const b2Put = await request(app)
      .put(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokB2}`)
      .send({ title: 'Hacked' });
    expect(b2Put.status).toBe(403);

    // Uninvited client cannot access project
    const c1Read = await request(app)
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokC1}`);
    expect(c1Read.status).toBe(403);

    // Client cannot access builder-only rating endpoint
    const clientRatings = await request(app)
      .get('/api/v1/ratings/me')
      .set('Authorization', `Bearer ${tokC1}`);
    expect(clientRatings.status).toBe(403);

    // Builder 1 cannot falsify verified client work in their portfolio
    const portAttempt = await request(app)
      .put('/api/v1/builders/me')
      .set('Authorization', `Bearer ${tokB1}`)
      .send({
        portfolio: [
          {
            title: 'Fake Verified Work',
            description: 'Attempt',
            category: 'Web Development',
            is_verified_client_work: true,
          },
        ],
      });
    expect(portAttempt.status).toBe(200);
    expect(portAttempt.body.data.portfolio[0].is_verified_client_work).toBe(false);

    // Builder 1 invites a new client, client accepts, then Builder 1 revokes access
    const invRes = await request(app)
      .post(`/api/v1/projects/${projectId}/invitations`)
      .set('Authorization', `Bearer ${tokB1}`)
      .send({ clientName: 'Invited Client', clientEmail: 'invited@client.com' });
    expect(invRes.status).toBe(201);
    const invToken = invRes.body.data.token;

    const accRes = await request(app)
      .post(`/api/v1/invitations/${invToken}/accept`)
      .send({ name: 'Invited Client', password: 'clientpass123' });
    expect(accRes.status).toBe(200);
    const tokInvited = accRes.body.data.accessToken;

    // Invited client can read project, but cannot freeze brief (builder-only)
    const invitedRead = await request(app)
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokInvited}`);
    expect(invitedRead.status).toBe(200);

    const invitedFreeze = await request(app)
      .post(`/api/v1/projects/${projectId}/brief/freeze`)
      .set('Authorization', `Bearer ${tokInvited}`)
      .send({});
    expect(invitedFreeze.status).toBe(403);

    // Reuse invite fails
    const reuseRes = await request(app)
      .post(`/api/v1/invitations/${invToken}/accept`)
      .send({ password: 'clientpass123' });
    expect(reuseRes.status).toBe(400);

    // Revoke client access
    await request(app)
      .post(`/api/v1/projects/${projectId}/invitations/${encodeURIComponent('invited@client.com')}/revoke`)
      .set('Authorization', `Bearer ${tokB1}`);

    const afterRevoke = await request(app)
      .get(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${tokInvited}`);
    expect(afterRevoke.status).toBe(403);
  });
});
