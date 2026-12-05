import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { generateSaltHex, hashPassword, verifyPassword } from './crypto';
import { authApi, ForbiddenError, RateLimitError } from './auth';
import { localAdapter } from './localAdapter';
import { db } from './db';

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(k: string) {
      return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null;
    },
    key(i: number) {
      return Object.keys(store)[i] || null;
    },
    removeItem(k: string) {
      delete store[k];
    },
    setItem(k: string, v: string) {
      store[k] = String(v);
    },
  };
}

describe('Auth, Invites, and Role Guards', () => {
  beforeEach(async () => {
    (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = createMemoryStorage();
    (globalThis as unknown as { localStorage: Storage }).localStorage = createMemoryStorage();
    await db.bundles.clear();
    await db.media.clear();
    await db.users.clear();
    await db.project_members.clear();
    await db.invites.clear();
  });

  it('hashes and verifies passwords with unique salts', async () => {
    const salt1 = generateSaltHex(16);
    const salt2 = generateSaltHex(16);
    const h1 = await hashPassword('secret123', salt1);
    const h2 = await hashPassword('secret123', salt2);

    expect(h1).not.toBe(h2);
    expect(await verifyPassword('secret123', salt1, h1)).toBe(true);
    expect(await verifyPassword('wrongpass', salt1, h1)).toBe(false);
  });

  it('signs up builder, blocks case-insensitive duplicate email, and signs in', async () => {
    const s = await authApi.signUpBuilder({
      name: 'Ronak Samal',
      email: 'Ronak@Example.com',
      password: 'password123',
    });
    expect(s.email).toBe('ronak@example.com');
    expect(s.role).toBe('builder');

    await expect(
      authApi.signUpBuilder({
        name: 'Ronak 2',
        email: 'ronak@example.com',
        password: 'password123',
      })
    ).rejects.toThrow(/already exists/i);

    authApi.signOut();
    const signedIn = await authApi.signIn({
      email: 'RONAK@example.com',
      password: 'password123',
      role: 'builder',
    });
    expect(signedIn.userId).toBe(s.userId);
  });

  it('rate-limits after 5 failed logins for the same email', async () => {
    await authApi.signUpBuilder({
      name: 'Tester',
      email: 'rate@test.com',
      password: 'password123',
    });
    authApi.signOut();

    for (let i = 0; i < 4; i++) {
      await expect(
        authApi.signIn({ email: 'rate@test.com', password: 'wrongpass', role: 'builder' })
      ).rejects.toThrow('Wrong email or password.');
    }

    await expect(
      authApi.signIn({ email: 'rate@test.com', password: 'wrongpass', role: 'builder' })
    ).rejects.toBeInstanceOf(RateLimitError);
  });

  it('creates, accepts, prevents reuse, expires, and removes invites', async () => {
    await authApi.signUpBuilder({
      name: 'Builder One',
      email: 'b1@test.com',
      password: 'password123',
    });
    const bundle = await localAdapter.createProject({
      title: 'Shop Site',
      client_name: 'Client One',
      raw_message: 'Need a 4 page website for my clothing store by May 20.',
    });

    const { token, invite } = await authApi.createInvite({
      projectId: bundle.project.id,
      clientName: 'Client One',
      clientEmail: 'c1@test.com',
    });

    // Client accepts invite
    authApi.signOut();
    const accepted = await authApi.acceptInvite({
      token,
      name: 'Client One',
      password: 'clientpass1',
    });
    expect(accepted.session.role).toBe('client');
    expect(accepted.projectId).toBe(bundle.project.id);

    // Reuse is blocked
    await expect(
      authApi.acceptInvite({ token, password: 'clientpass1' })
    ).rejects.toThrow(/no longer valid/i);

    // Expired invite check
    await authApi.signIn({ email: 'b1@test.com', password: 'password123', role: 'builder' });
    const expInv = await authApi.createInvite({
      projectId: bundle.project.id,
      clientName: 'Client Two',
      clientEmail: 'c2@test.com',
    });
    await db.invites.update(expInv.invite.id, {
      expires_at: new Date(Date.now() - 1000).toISOString(),
    });
    const fetchedExp = await authApi.getInvite(expInv.token);
    expect(fetchedExp?.invite.status).toBe('expired');

    // Remove client access
    await authApi.removeClientAccess(bundle.project.id, 'c1@test.com');
    await authApi.signIn({ email: 'c1@test.com', password: 'clientpass1', role: 'client' });
    await expect(localAdapter.getProject(bundle.project.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect(invite.project_id).toBe(bundle.project.id);
  });

  it('prefers tab sessionStorage over device localStorage', async () => {
    const tabSession = {
      userId: 'tab-user',
      role: 'client' as const,
      name: 'Tab Client',
      email: 'tab@test.com',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    };
    const devSession = {
      userId: 'dev-user',
      role: 'builder' as const,
      name: 'Device Builder',
      email: 'dev@test.com',
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    };
    localStorage.setItem('briefloop_device_session', JSON.stringify(devSession));
    sessionStorage.setItem('briefloop_tab_session', JSON.stringify(tabSession));

    expect(authApi.getSession()?.userId).toBe('tab-user');
  });

  it('enforces builder-only and membership guards in the data adapter', async () => {
    // Builder 1 creates a project
    await authApi.signUpBuilder({
      name: 'Builder A',
      email: 'ba@test.com',
      password: 'password123',
    });
    const bundle = await localAdapter.createProject({
      title: 'Private Project',
      client_name: 'Client X',
      raw_message: 'Need a website with 4 pages by May 25.',
    });

    // Builder 2 cannot read Builder 1's project
    authApi.signOut();
    await authApi.signUpBuilder({
      name: 'Builder B',
      email: 'bb@test.com',
      password: 'password123',
    });
    await expect(localAdapter.getProject(bundle.project.id)).rejects.toBeInstanceOf(ForbiddenError);

    // Client not in project cannot read it
    authApi.signOut();
    await authApi.loginAsDemo('client');
    await expect(localAdapter.getProject(bundle.project.id)).rejects.toBeInstanceOf(ForbiddenError);

    // Invited client CAN read, but CANNOT call builder-only freezeBrief
    await authApi.loginAsDemo('client', bundle.project.id);
    const loaded = await localAdapter.getProject(bundle.project.id);
    expect(loaded?.project.id).toBe(bundle.project.id);
    await expect(localAdapter.freezeBrief(bundle.project.id)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
