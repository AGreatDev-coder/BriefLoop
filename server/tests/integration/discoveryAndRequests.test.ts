import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/database.js';
import { hashPassword } from '../../src/utils/crypto.js';
import { app, resetTestDatabase } from './helpers.js';

describe('Fair Discovery, Saved Builders & Project Request Lifecycle Integration Tests', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  async function seedDiverseBuilders() {
    const passHash = await hashPassword('password123');
    const specs = [
      {
        name: 'Top Rated React',
        email: 'top@b.test',
        rating: 1410,
        skills: ['React', 'Node.js'],
        category: 'Web Development',
        exp: 'Expert' as const,
        avail: 'Available' as const,
        location: 'Bengaluru',
        priceMin: 30000,
        completed: 12,
        memberSince: '2024-06-01',
      },
      {
        name: 'Low Rated Beginner',
        email: 'low@b.test',
        rating: 620,
        skills: ['React', 'Python'],
        category: 'AI/ML',
        exp: 'Beginner' as const,
        avail: 'Available' as const,
        location: 'Remote',
        priceMin: 8000,
        completed: 1,
        memberSince: '2026-12-01',
      },
      {
        name: 'Fresh Newcomer',
        email: 'new@b.test',
        rating: 1000,
        skills: ['Flutter', 'Figma'],
        category: 'Mobile App Development',
        exp: 'Intermediate' as const,
        avail: 'Limited_Availability' as const,
        location: 'Mumbai',
        priceMin: 18000,
        completed: 0,
        memberSince: '2026-12-04',
      },
    ];

    const ids: string[] = [];
    for (const s of specs) {
      const u = await prisma.user.create({
        data: { name: s.name, email: s.email, passwordHash: passHash, roles: ['BUILDER'] },
      });
      const bp = await prisma.builderProfile.create({
        data: {
          userId: u.id,
          fullName: s.name,
          professionalTitle: `${s.name} Specialist`,
          bio: `Bio for ${s.name}`,
          location: s.location,
          experienceLevel: s.exp,
          availability: s.avail,
          published: true,
          memberSince: s.memberSince,
          primarySkills: s.skills,
          preferredCategories: [s.category],
          buildRating: s.rating,
          completedProjects: s.completed,
        },
      });
      await prisma.builderService.create({
        data: {
          builderId: bp.id,
          title: `${s.category} Package`,
          category: s.category,
          priceMin: s.priceMin,
          priceMax: s.priceMin + 15000,
          priceLabel: `₹${s.priceMin}`,
          deliveryDays: 14,
          technologies: s.skills,
        },
      });
      ids.push(u.id);
    }
    return ids;
  }

  it('discovers all published builders fairly (including 620 BR & newcomers), supports all filters and deterministic pagination', async () => {
    await seedDiverseBuilders();

    // All 3 builders are visible regardless of Build Rating
    const allRes = await request(app).get('/api/v1/discovery/builders?limit=2&page=1');
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.allMatchingCount).toBe(3);
    expect(allRes.body.data.results).toHaveLength(2);

    const page2Res = await request(app).get('/api/v1/discovery/builders?limit=2&page=2');
    expect(page2Res.body.data.results).toHaveLength(1);

    // No duplicate items across pages
    const page1Ids = allRes.body.data.results.map((b: any) => b.user_id);
    const page2Ids = page2Res.body.data.results.map((b: any) => b.user_id);
    expect(page1Ids).not.toContain(page2Ids[0]);

    // Lower-rated builder (620 BR) appears when filtering by React or below_700
    const reactRes = await request(app).get('/api/v1/discovery/builders?skills=React');
    expect(reactRes.body.data.results.some((b: any) => b.build_rating === 620)).toBe(true);
    expect(reactRes.body.data.results.some((b: any) => b.build_rating === 1410)).toBe(true);

    const lowRangeRes = await request(app).get('/api/v1/discovery/builders?ratingRange=below_700');
    expect(lowRangeRes.body.data.results).toHaveLength(1);
    expect(lowRangeRes.body.data.results[0].build_rating).toBe(620);

    // Budget + availability + category combined filter
    const budgetRes = await request(app).get(
      '/api/v1/discovery/builders?maxBudget=10000&availability=Available&category=AI%2FML'
    );
    expect(budgetRes.body.data.results).toHaveLength(1);
    expect(budgetRes.body.data.results[0].full_name).toBe('Low Rated Beginner');

    // Highest rating sort
    const sortedRes = await request(app).get('/api/v1/discovery/builders?sortBy=highest_rating');
    expect(sortedRes.body.data.results.map((b: any) => b.build_rating)).toEqual([1410, 1000, 620]);
  });

  it('runs saved builders, comparison, and complete project request lifecycle without duplicate project creation', async () => {
    const [b1Id, b2Id] = await seedDiverseBuilders();

    const cReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Client Buyer',
      email: 'buyer@c.test',
      password: 'password123',
      role: 'client',
    });
    const tokC = cReg.body.data.accessToken;

    // Save & compare builders (prevent duplicate save)
    await request(app)
      .post(`/api/v1/clients/me/saved-builders/${b1Id}`)
      .set('Authorization', `Bearer ${tokC}`)
      .send({ folder: 'Top Picks', note: 'Strong React' });
    await request(app)
      .post(`/api/v1/clients/me/saved-builders/${b1Id}`)
      .set('Authorization', `Bearer ${tokC}`)
      .send({ folder: 'Top Picks' });
    await request(app)
      .post(`/api/v1/clients/me/saved-builders/${b2Id}`)
      .set('Authorization', `Bearer ${tokC}`)
      .send({ folder: 'Shortlist' });

    const savedList = await request(app)
      .get('/api/v1/clients/me/saved-builders')
      .set('Authorization', `Bearer ${tokC}`);
    expect(savedList.body.data).toHaveLength(2);

    const cmpRes = await request(app)
      .post('/api/v1/clients/me/compare-builders')
      .set('Authorization', `Bearer ${tokC}`)
      .send({ builderIds: [b1Id, b2Id] });
    expect(cmpRes.status).toBe(200);
    expect(cmpRes.body.data.builders).toHaveLength(2);

    // Client submits project request -> does NOT create project yet
    const reqRes = await request(app)
      .post('/api/v1/project-requests')
      .set('Authorization', `Bearer ${tokC}`)
      .send({
        builder_id: b1Id,
        title: 'SaaS Analytics MVP',
        description: 'Need React + Node.js analytics dashboard with auth and exports.',
        category: 'Web Development',
        budget: '₹45,000',
        expected_deadline: '2027-01-20',
        project_weight: 'Heavy',
        features: ['React', 'Node.js', 'Charts'],
      });
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.data.id;
    expect(await prisma.project.count()).toBe(0);

    // Submit second request & cancel it
    const reqCancel = await request(app)
      .post('/api/v1/project-requests')
      .set('Authorization', `Bearer ${tokC}`)
      .send({
        builder_id: b2Id,
        title: 'Cancelled Experiment',
        description: 'Testing request cancellation flow.',
        budget: '₹12,000',
        expected_deadline: '2027-01-15',
      });
    const cancelRes = await request(app)
      .post(`/api/v1/project-requests/${reqCancel.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${tokC}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');

    // Builder logs in, requests clarification, then accepts (preventing duplicate acceptance)
    const bLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'top@b.test',
      password: 'password123',
      role: 'builder',
    });
    const tokB = bLogin.body.data.accessToken;

    const clarRes = await request(app)
      .post(`/api/v1/project-requests/${requestId}/clarification`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({ note: 'Do you need CSV and PDF export?' });
    expect(clarRes.status).toBe(200);
    expect(clarRes.body.data.status).toBe('clarification_requested');

    const accRes = await request(app)
      .post(`/api/v1/project-requests/${requestId}/accept`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({ note: 'Let us begin!' });
    expect(accRes.status).toBe(200);
    expect(accRes.body.data.request.status).toBe('accepted');
    const createdProjectId = accRes.body.data.bundle.project.id;

    // Duplicate accept blocked
    const dupAccept = await request(app)
      .post(`/api/v1/project-requests/${requestId}/accept`)
      .set('Authorization', `Bearer ${tokB}`)
      .send({});
    expect(dupAccept.status).toBe(409);
    expect(await prisma.project.count()).toBe(1);

    // Both builder and client see the project in their dashboards & project lists
    const bDash = await request(app)
      .get('/api/v1/builder/dashboard')
      .set('Authorization', `Bearer ${tokB}`);
    expect(bDash.status).toBe(200);
    expect(bDash.body.data.activeProjects.some((p: any) => p.id === createdProjectId)).toBe(true);

    const cDash = await request(app)
      .get('/api/v1/client/dashboard')
      .set('Authorization', `Bearer ${tokC}`);
    expect(cDash.status).toBe(200);
    expect(cDash.body.data.activeProjects.some((p: any) => p.id === createdProjectId)).toBe(true);
  });
});
