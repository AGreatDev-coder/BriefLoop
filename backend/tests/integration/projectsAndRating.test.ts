import request from 'supertest';
import { addDays, format, subDays } from 'date-fns';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/database.js';
import {
  applyProjectCompletionRatingTx,
  reconcileOverdueProjectsForBuilder,
} from '../../src/services/ratingEngine.js';
import { app, resetTestDatabase } from './helpers.js';

describe('Project Lifecycle & Server-Side Build Rating Integration Tests', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  it('executes full project workflow: create, freeze brief, milestones, updates, chat, feedback, and rating completion', async () => {
    const bReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Ronak Builder',
      email: 'ronak@proj.test',
      password: 'password123',
      role: 'builder',
    });
    const tokB = bReg.body.data.accessToken;
    const builderId = bReg.body.data.session.userId;

    // Initial rating is 1000 BR
    const initRating = await request(app)
      .get('/api/v1/ratings/me')
      .set('Authorization', `Bearer ${tokB}`);
    expect(initRating.status).toBe(200);
    expect(initRating.body.data.score).toBe(1000);

    // Create project with future deadline (early completion when closed!)
    const futureDeadline = format(addDays(new Date(), 10), 'yyyy-MM-dd');
    const createRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokB}`)
      .send({
        title: 'KalaVastra Shop',
        client_name: 'Rohan',
        raw_message:
          'Need a 4-page clothing store website with WhatsApp order button and budget ₹30,000 by May 25.',
        override_type: 'ecommerce',
        deadline_iso: futureDeadline,
      });
    expect(createRes.status).toBe(201);
    const projectId = createRes.body.data.project.id;

    // Invite & join client
    const inv = await request(app)
      .post(`/api/v1/projects/${projectId}/invitations`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({ clientName: 'Rohan', clientEmail: 'rohan@client.test' });
    const acc = await request(app)
      .post(`/api/v1/invitations/${inv.body.data.token}/accept`)
      .send({ name: 'Rohan', password: 'password123' });
    const tokC = acc.body.data.accessToken;

    // Freeze brief
    const freezeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/brief/freeze`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({});
    expect(freezeRes.status).toBe(200);
    expect(freezeRes.body.data.project.frozen_version).toBe(1);

    // Add milestone & mark done, then client approves
    const addMs = await request(app)
      .post(`/api/v1/projects/${projectId}/milestones`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({ title: 'Mobile Grid Polish', category: 'UI' });
    expect(addMs.status).toBe(201);
    const milestones = addMs.body.data.milestones;
    for (const m of milestones) {
      await request(app)
        .put(`/api/v1/projects/${projectId}/milestones/${m.id}`)
        .set('Authorization', `Bearer ${tokB}`)
        .send({ status: 'done' });
      const appr = await request(app)
        .post(`/api/v1/projects/${projectId}/milestones/${m.id}/approve`)
        .set('Authorization', `Bearer ${tokC}`);
      expect(appr.status).toBe(200);
    }

    // Post daily update today and prevent duplicate on same day
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const upd1 = await request(app)
      .post(`/api/v1/projects/${projectId}/updates`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({
        date: todayStr,
        note: 'Shipped storefront and mobile grid.',
        client_summary: 'Storefront is live on preview.',
      });
    expect(upd1.status).toBe(201);

    const dupUpd = await request(app)
      .post(`/api/v1/projects/${projectId}/updates`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({
        date: todayStr,
        note: 'Second update same day',
        client_summary: 'Should be blocked',
      });
    expect(dupUpd.status).toBe(409);

    // Client reacts to update
    const updateId = upd1.body.data.daily_updates[0].id;
    const reactRes = await request(app)
      .post(`/api/v1/projects/${projectId}/updates/${updateId}/react`)
      .set('Authorization', `Bearer ${tokC}`)
      .send({ kind: 'looks_good', comment: 'Super clean!' });
    expect(reactRes.status).toBe(200);
    expect(reactRes.body.data.daily_updates[0].reactions).toHaveLength(1);

    // Client sends message -> server enforces sender='client' even if client tries to spoof
    const msgRes = await request(app)
      .post(`/api/v1/projects/${projectId}/messages`)
      .set('Authorization', `Bearer ${tokC}`)
      .send({ text: 'We have 18 kurtis ready for launch.', sender: 'builder' });
    expect(msgRes.status).toBe(201);
    const lastMsg = msgRes.body.data.messages[msgRes.body.data.messages.length - 1];
    expect(lastMsg.sender).toBe('client');

    // Client submits feedback -> classified as change_request
    const fbRes = await request(app)
      .post(`/api/v1/projects/${projectId}/feedback`)
      .set('Authorization', `Bearer ${tokC}`)
      .send({
        target_type: 'brief',
        target_id: 'brief',
        target_label: 'Brief',
        text: 'Ek aur coupon code box aur Razorpay bhi chahiye.',
      });
    expect(fbRes.status).toBe(201);
    expect(fbRes.body.data.feedback[0].classification).toBe('change_request');

    // Complete project -> triggers server-side Elo rating transaction
    const closeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/complete`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.project.status).toBe('closed');

    // Calling complete again is idempotent (no duplicate rating transaction!)
    await prisma.$transaction((tx) => applyProjectCompletionRatingTx(tx, projectId));
    const ratingRes = await request(app)
      .get('/api/v1/ratings/me/analytics')
      .set('Authorization', `Bearer ${tokB}`);
    expect(ratingRes.status).toBe(200);
    expect(ratingRes.body.data.transactions).toHaveLength(1);
    expect(ratingRes.body.data.score).toBeGreaterThan(1000);
    expect(ratingRes.body.data.transactions[0].calculation_breakdown.formula).toContain('BR');

    // Builder profile automatically reflects completed_projects=1 & verified portfolio item
    const profRes = await request(app)
      .get('/api/v1/builders/me')
      .set('Authorization', `Bearer ${tokB}`);
    expect(profRes.body.data.completed_projects).toBe(1);
    expect(profRes.body.data.build_rating).toBe(ratingRes.body.data.score);
    expect(profRes.body.data.portfolio.some((p: any) => p.is_verified_client_work)).toBe(true);
    expect(builderId).toBeTruthy();
  });

  it('handles paused/cancelled immunity, overdue reconciliation, and concurrent rating transactions safely', async () => {
    const bReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Concurrent Builder',
      email: 'conc@proj.test',
      password: 'password123',
      role: 'builder',
    });
    const tokB = bReg.body.data.accessToken;
    const builderId = bReg.body.data.session.userId;

    // Create 2 projects that can be completed concurrently and 1 paused overdue project
    const p1 = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokB}`)
      .send({
        title: 'Project Alpha',
        client_name: 'Client A',
        raw_message: 'Build 3 page website by May 25 with ₹20,000 budget.',
        deadline_iso: format(addDays(new Date(), 8), 'yyyy-MM-dd'),
      });
    const p2 = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokB}`)
      .send({
        title: 'Project Beta',
        client_name: 'Client B',
        raw_message: 'Build 5 page ecommerce store by May 28 with ₹35,000 budget.',
        deadline_iso: format(addDays(new Date(), 8), 'yyyy-MM-dd'),
      });
    const pPaused = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokB}`)
      .send({
        title: 'Paused Project',
        client_name: 'Client C',
        raw_message: 'Build landing page.',
        deadline_iso: format(subDays(new Date(), 5), 'yyyy-MM-dd'),
      });

    await request(app)
      .post(`/api/v1/projects/${pPaused.body.data.project.id}/pause`)
      .set('Authorization', `Bearer ${tokB}`);

    // Reconcile overdue projects -> paused project MUST NOT be penalized
    await reconcileOverdueProjectsForBuilder(builderId);
    const txsAfterPauseCheck = await prisma.buildRatingTransaction.findMany({
      where: { userId: builderId },
    });
    expect(txsAfterPauseCheck).toHaveLength(0);

    // Mark milestones done on p1 & p2 and complete concurrently!
    for (const pid of [p1.body.data.project.id, p2.body.data.project.id]) {
      const ms = await prisma.milestone.findMany({ where: { projectId: pid } });
      await prisma.milestone.updateMany({ where: { id: { in: ms.map((m) => m.id) } }, data: { status: 'DONE' } });
    }

    await Promise.all([
      request(app).post(`/api/v1/projects/${p1.body.data.project.id}/complete`).set('Authorization', `Bearer ${tokB}`),
      request(app).post(`/api/v1/projects/${p2.body.data.project.id}/complete`).set('Authorization', `Bearer ${tokB}`),
    ]);

    const txs = await prisma.buildRatingTransaction.findMany({
      where: { userId: builderId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    expect(txs).toHaveLength(2);
    // Sequential integrity: second transaction's previousRating MUST equal first transaction's currentRating!
    expect(txs[1].previousRating).toBe(txs[0].currentRating);

    // Delete a draft/active project
    const delRes = await request(app)
      .delete(`/api/v1/projects/${pPaused.body.data.project.id}`)
      .set('Authorization', `Bearer ${tokB}`);
    expect(delRes.status).toBe(200);
  });
});
