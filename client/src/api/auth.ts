import { addDays } from 'date-fns';
import {
  generateSaltHex,
  hashPassword,
  hashTokenSha256,
  verifyPassword,
} from './crypto';
import { db } from './db';
import {
  cacheHttpSession,
  clearHttpAuthTokens,
  HttpApiError,
  httpRequest,
  readCachedHttpSession,
  setHttpAuthTokens,
} from './httpClient';
import {
  AuthSession,
  InviteRecord,
  ProjectMemberRecord,
  UserRecord,
  UserRole,
} from './types';

export class ForbiddenError extends Error {
  constructor(message = 'You do not have access to this project.') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends Error {
  constructor(message = 'You do not have access to this project.') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class RateLimitError extends Error {
  retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super('Too many tries. Wait a moment and try again.');
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface InviteDetails {
  invite: InviteRecord;
  projectTitle: string;
  builderName: string;
  hasExistingAccount: boolean;
}

export interface AuthApi {
  signUpBuilder(input: {
    name: string;
    email: string;
    password: string;
    keepLoggedIn?: boolean;
    role?: UserRole;
    roles?: UserRole[];
  }): Promise<AuthSession>;
  signUp(input: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    roles?: UserRole[];
    keepLoggedIn?: boolean;
  }): Promise<AuthSession>;
  signIn(input: {
    email: string;
    password: string;
    role: UserRole;
    keepLoggedIn?: boolean;
  }): Promise<AuthSession>;
  signOut(): void;
  getSession(): AuthSession | null;
  restoreSession(): Promise<AuthSession | null>;
  createInvite(input: {
    projectId: string;
    clientName: string;
    clientEmail: string;
  }): Promise<{ invite: InviteRecord; token: string }>;
  getInvite(token: string): Promise<InviteDetails | null>;
  acceptInvite(input: {
    token: string;
    name?: string;
    password?: string;
    keepLoggedIn?: boolean;
  }): Promise<{ session: AuthSession; projectId: string }>;
  listInvites(projectId: string): Promise<
    Array<{
      id: string;
      name: string;
      email: string;
      status: 'invited' | 'joined' | 'expired' | 'removed';
      userId?: string;
    }>
  >;
  removeClientAccess(projectId: string, emailOrUserId: string): Promise<void>;
  resetPasswordDemo(input: {
    email: string;
    newPassword?: string;
  }): Promise<{ canSetPassword: boolean }>;
  ensureDemoSeed(): Promise<void>;
  loginAsDemo(role: UserRole, projectId?: string): Promise<AuthSession>;
  switchActiveRole(role: UserRole): Promise<AuthSession>;
  checkRateLimit(email: string): number;
}

const TAB_SESSION_KEY = 'briefloop_tab_session';
const DEVICE_SESSION_KEY = 'briefloop_device_session';
const RATE_LIMIT_KEY = 'briefloop_login_attempts';

export const DEMO_BUILDER_EMAIL = 'builder@demo.briefloop';
export const DEMO_CLIENT_EMAIL = 'client@demo.briefloop';
export const DEMO_PASSWORD = 'demo12345';

function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function randomInviteToken(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'inv_';
  for (let i = 0; i < 18; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getStorage(type: 'session' | 'local'): Storage | null {
  try {
    if (type === 'session' && typeof sessionStorage !== 'undefined') return sessionStorage;
    if (type === 'local' && typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

function saveSession(session: AuthSession, keepLoggedIn = false): void {
  const sStore = getStorage('session');
  if (sStore) sStore.setItem(TAB_SESSION_KEY, JSON.stringify(session));
  if (keepLoggedIn) {
    const lStore = getStorage('local');
    if (lStore) lStore.setItem(DEVICE_SESSION_KEY, JSON.stringify(session));
  }
}

function readValidSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.userId || !parsed?.expiresAt) return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getAttemptsMap(): Record<string, { fails: number[]; blockedUntil?: number }> {
  const lStore = getStorage('local');
  if (!lStore) return {};
  try {
    return JSON.parse(lStore.getItem(RATE_LIMIT_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveAttemptsMap(map: Record<string, { fails: number[]; blockedUntil?: number }>) {
  const lStore = getStorage('local');
  if (lStore) lStore.setItem(RATE_LIMIT_KEY, JSON.stringify(map));
}

function recordFailedAttempt(email: string): void {
  const key = email.trim().toLowerCase();
  const map = getAttemptsMap();
  const now = Date.now();
  const windowStart = now - 10 * 60 * 1000;
  const entry = map[key] || { fails: [] };
  entry.fails = entry.fails.filter((t) => t > windowStart);
  entry.fails.push(now);
  if (entry.fails.length >= 5) {
    entry.blockedUntil = now + 30 * 1000;
    entry.fails = [];
  }
  map[key] = entry;
  saveAttemptsMap(map);
}

function clearFailedAttempts(email: string): void {
  const key = email.trim().toLowerCase();
  const map = getAttemptsMap();
  if (map[key]) {
    delete map[key];
    saveAttemptsMap(map);
  }
}

export const localAuthAdapter: AuthApi = {
  checkRateLimit(email: string): number {
    const key = email.trim().toLowerCase();
    const map = getAttemptsMap();
    const entry = map[key];
    if (!entry?.blockedUntil) return 0;
    const remMs = entry.blockedUntil - Date.now();
    if (remMs <= 0) {
      delete map[key];
      saveAttemptsMap(map);
      return 0;
    }
    return Math.ceil(remMs / 1000);
  },

  getSession(): AuthSession | null {
    const sStore = getStorage('session');
    const tabSession = readValidSession(sStore?.getItem(TAB_SESSION_KEY) || null);
    if (tabSession) return tabSession;

    const lStore = getStorage('local');
    const deviceSession = readValidSession(lStore?.getItem(DEVICE_SESSION_KEY) || null);
    if (deviceSession && sStore) {
      sStore.setItem(TAB_SESSION_KEY, JSON.stringify(deviceSession));
    }
    return deviceSession;
  },

  async restoreSession(): Promise<AuthSession | null> {
    return this.getSession();
  },

  signOut(): void {
    const current = this.getSession();
    const sStore = getStorage('session');
    if (sStore) sStore.removeItem(TAB_SESSION_KEY);

    const lStore = getStorage('local');
    if (lStore && current) {
      const device = readValidSession(lStore.getItem(DEVICE_SESSION_KEY));
      if (device && device.userId === current.userId) {
        lStore.removeItem(DEVICE_SESSION_KEY);
      }
    }
  },

  async signUp(input) {
    return this.signUpBuilder(input);
  },

  async signUpBuilder({ name, email, password, keepLoggedIn = false, role = 'builder', roles }): Promise<AuthSession> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (cleanName.length < 2) throw new Error('Enter your name (at least 2 characters).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email.');
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');

    const existing = await db.users.where('email').equals(cleanEmail).first();
    if (existing) {
      throw new Error('An account with this email already exists.');
    }

    const salt = generateSaltHex(16);
    const password_hash = await hashPassword(password, salt);
    const assignedRoles = roles?.length ? Array.from(new Set([role, ...roles])) : [role];
    const user: UserRecord = {
      id: uuid(),
      name: cleanName,
      email: cleanEmail,
      password_hash,
      salt,
      role,
      roles: assignedRoles,
      created_at: new Date().toISOString(),
    };
    await db.users.put(user);

    const session: AuthSession = {
      userId: user.id,
      role,
      roles: assignedRoles,
      name: user.name,
      email: user.email,
      expiresAt: addDays(new Date(), keepLoggedIn ? 30 : 7).toISOString(),
    };
    saveSession(session, keepLoggedIn);
    return session;
  },

  async signIn({ email, password, role, keepLoggedIn = false }): Promise<AuthSession> {
    const cleanEmail = email.trim().toLowerCase();
    const waitSec = this.checkRateLimit(cleanEmail);
    if (waitSec > 0) {
      throw new RateLimitError(waitSec);
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Enter a valid email.');
    }
    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }

    const user = await db.users.where('email').equals(cleanEmail).first();
    const allowedRoles = user?.roles?.length ? user.roles : user ? [user.role] : [];
    if (!user || !allowedRoles.includes(role)) {
      recordFailedAttempt(cleanEmail);
      const nowBlocked = this.checkRateLimit(cleanEmail);
      if (nowBlocked > 0) throw new RateLimitError(nowBlocked);
      throw new Error('Wrong email or password.');
    }

    const valid = await verifyPassword(password, user.salt, user.password_hash);
    if (!valid) {
      recordFailedAttempt(cleanEmail);
      const nowBlocked = this.checkRateLimit(cleanEmail);
      if (nowBlocked > 0) throw new RateLimitError(nowBlocked);
      throw new Error('Wrong email or password.');
    }

    clearFailedAttempts(cleanEmail);
    const session: AuthSession = {
      userId: user.id,
      role,
      name: user.name,
      email: user.email,
      expiresAt: addDays(new Date(), keepLoggedIn ? 30 : 7).toISOString(),
    };
    saveSession(session, keepLoggedIn);
    return session;
  },

  async createInvite({ projectId, clientName, clientEmail }) {
    const session = this.getSession();
    if (!session || session.role !== 'builder') {
      throw new ForbiddenError('Only builders can invite clients.');
    }
    const bundle = await db.bundles.get(projectId);
    if (!bundle || (bundle.project.builder_id && bundle.project.builder_id !== session.userId)) {
      throw new ForbiddenError('You do not have access to this project.');
    }

    const cleanEmail = clientEmail.trim().toLowerCase();
    const cleanName = clientName.trim();
    if (cleanName.length < 2) throw new Error('Enter client name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Enter a valid email.');

    // Mark any prior pending invites for this email on this project as removed
    const oldInvites = await db.invites.where('project_id').equals(projectId).toArray();
    for (const inv of oldInvites) {
      if (inv.email === cleanEmail && inv.status === 'pending') {
        await db.invites.update(inv.id, { status: 'removed' });
      }
    }

    const token = randomInviteToken();
    const token_hash = await hashTokenSha256(token);
    const invite: InviteRecord = {
      id: uuid(),
      project_id: projectId,
      email: cleanEmail,
      name: cleanName,
      token_hash,
      status: 'pending',
      expires_at: addDays(new Date(), 14).toISOString(),
      created_by: session.userId,
      created_at: new Date().toISOString(),
    };
    await db.invites.put(invite);

    return { invite, token };
  },

  async getInvite(token: string): Promise<InviteDetails | null> {
    const tokenHash = await hashTokenSha256(token.trim());
    const inv = await db.invites.where('token_hash').equals(tokenHash).first();
    if (!inv) return null;

    if (inv.status === 'pending' && new Date(inv.expires_at).getTime() <= Date.now()) {
      await db.invites.update(inv.id, { status: 'expired' });
      inv.status = 'expired';
    }

    const bundle = await db.bundles.get(inv.project_id);
    const builder = await db.users.get(inv.created_by);
    const existingUser = await db.users.where('email').equals(inv.email).first();

    return {
      invite: inv,
      projectTitle: bundle?.project.title || 'Project',
      builderName: builder?.name || 'Your builder',
      hasExistingAccount: Boolean(existingUser),
    };
  },

  async acceptInvite({ token, name, password, keepLoggedIn = false }) {
    const details = await this.getInvite(token);
    if (!details || details.invite.status !== 'pending') {
      throw new Error('This invite is no longer valid. Ask your builder for a new one.');
    }

    const inv = details.invite;
    let user = await db.users.where('email').equals(inv.email).first();

    if (!user) {
      if (!password || password.length < 8) {
        throw new Error('Password must be at least 8 characters.');
      }
      const salt = generateSaltHex(16);
      const password_hash = await hashPassword(password, salt);
      user = {
        id: uuid(),
        name: (name || inv.name).trim(),
        email: inv.email,
        password_hash,
        salt,
        role: 'client',
        created_at: new Date().toISOString(),
      };
      await db.users.put(user);
    } else if (password) {
      // Existing user verifying password (or re-issued invite password reset)
      const valid = await verifyPassword(password, user.salt, user.password_hash);
      if (!valid) {
        // Allow re-issued invite to set new password if they didn't match, OR require login?
        // Per 6.6: re-issuing an invite for an existing client lets them set a new password or log in!
        if (password.length < 8) throw new Error('Password must be at least 8 characters.');
        const salt = generateSaltHex(16);
        const password_hash = await hashPassword(password, salt);
        await db.users.update(user.id, { password_hash, salt });
        user = { ...user, password_hash, salt };
      }
    } else {
      throw new Error('Enter your password to join.');
    }

    const existingMember = await db.project_members
      .where('[project_id+user_id]')
      .equals([inv.project_id, user.id])
      .first();

    if (existingMember) {
      await db.project_members.update(existingMember.id, { status: 'joined' });
    } else {
      const member: ProjectMemberRecord = {
        id: uuid(),
        project_id: inv.project_id,
        user_id: user.id,
        role: 'client',
        status: 'joined',
      };
      await db.project_members.put(member);
    }

    await db.invites.update(inv.id, { status: 'used' });

    const session: AuthSession = {
      userId: user.id,
      role: 'client',
      name: user.name,
      email: user.email,
      expiresAt: addDays(new Date(), keepLoggedIn ? 30 : 7).toISOString(),
    };
    saveSession(session, keepLoggedIn);

    return { session, projectId: inv.project_id };
  },

  async listInvites(projectId: string) {
    const invites = await db.invites.where('project_id').equals(projectId).toArray();
    const members = await db.project_members.where('project_id').equals(projectId).toArray();
    const clientUsers = await Promise.all(
      members.filter((m) => m.role === 'client').map((m) => db.users.get(m.user_id))
    );

    const byEmail = new Map<
      string,
      { id: string; name: string; email: string; status: 'invited' | 'joined' | 'expired' | 'removed'; userId?: string }
    >();

    for (const u of clientUsers) {
      if (u) {
        byEmail.set(u.email, {
          id: u.id,
          name: u.name,
          email: u.email,
          status: 'joined',
          userId: u.id,
        });
      }
    }

    for (const inv of invites) {
      if (inv.status === 'removed') continue;
      if (!byEmail.has(inv.email)) {
        byEmail.set(inv.email, {
          id: inv.id,
          name: inv.name,
          email: inv.email,
          status: inv.status === 'used' ? 'joined' : inv.status === 'expired' ? 'expired' : 'invited',
        });
      }
    }

    return Array.from(byEmail.values());
  },

  async removeClientAccess(projectId: string, emailOrUserId: string): Promise<void> {
    const session = this.getSession();
    if (!session || session.role !== 'builder') {
      throw new ForbiddenError('Only builders can remove client access.');
    }
    const clean = emailOrUserId.trim().toLowerCase();
    const members = await db.project_members.where('project_id').equals(projectId).toArray();
    for (const m of members) {
      const u = await db.users.get(m.user_id);
      if (m.user_id === emailOrUserId || u?.email === clean) {
        await db.project_members.delete(m.id);
      }
    }
    const invites = await db.invites.where('project_id').equals(projectId).toArray();
    for (const inv of invites) {
      if (inv.email === clean || inv.id === emailOrUserId) {
        await db.invites.update(inv.id, { status: 'removed' });
      }
    }
  },

  async resetPasswordDemo({ email, newPassword }): Promise<{ canSetPassword: boolean }> {
    const cleanEmail = email.trim().toLowerCase();
    const user = await db.users.where('email').equals(cleanEmail).first();
    if (!user || user.role !== 'builder') {
      // Neutral response; never leak whether email exists
      return { canSetPassword: false };
    }
    if (newPassword) {
      if (newPassword.length < 8) throw new Error('Password must be at least 8 characters.');
      const salt = generateSaltHex(16);
      const password_hash = await hashPassword(newPassword, salt);
      await db.users.update(user.id, { password_hash, salt });
    }
    return { canSetPassword: true };
  },

  async ensureDemoSeed(): Promise<void> {
    let builder = await db.users.where('email').equals(DEMO_BUILDER_EMAIL).first();
    if (!builder) {
      const salt = generateSaltHex(16);
      const password_hash = await hashPassword(DEMO_PASSWORD, salt);
      builder = {
        id: 'demo-builder-id',
        name: 'Ronak (Demo Builder)',
        email: DEMO_BUILDER_EMAIL,
        password_hash,
        salt,
        role: 'builder',
        created_at: new Date().toISOString(),
      };
      await db.users.put(builder);
    }

    let client = await db.users.where('email').equals(DEMO_CLIENT_EMAIL).first();
    if (!client) {
      const salt = generateSaltHex(16);
      const password_hash = await hashPassword(DEMO_PASSWORD, salt);
      client = {
        id: 'demo-client-id',
        name: 'Rohan Mehra (Demo Client)',
        email: DEMO_CLIENT_EMAIL,
        password_hash,
        salt,
        role: 'client',
        created_at: new Date().toISOString(),
      };
      await db.users.put(client);
    }

    // Migrate any existing projects without builder_id to the demo builder
    const bundles = await db.bundles.toArray();
    for (const b of bundles) {
      if (!b.project.builder_id) {
        b.project.builder_id = builder.id;
        await db.bundles.put(b);
      }
    }
  },

  async loginAsDemo(role: UserRole, projectId?: string): Promise<AuthSession> {
    await this.ensureDemoSeed();

    if (role === 'builder') {
      const builder = (await db.users.where('email').equals(DEMO_BUILDER_EMAIL).first())!;
      const session: AuthSession = {
        userId: builder.id,
        role: 'builder',
        name: builder.name,
        email: builder.email,
        expiresAt: addDays(new Date(), 7).toISOString(),
      };
      saveSession(session, false);
      return session;
    }

    // Client demo: attach to projectId if provided (if no real client yet, attach demo client)
    const demoClient = (await db.users.where('email').equals(DEMO_CLIENT_EMAIL).first())!;
    let targetUser = demoClient;

    if (projectId) {
      const members = await db.project_members.where('project_id').equals(projectId).toArray();
      const firstClientMember = members.find((m) => m.role === 'client' && m.status === 'joined');
      if (firstClientMember) {
        const u = await db.users.get(firstClientMember.user_id);
        if (u) targetUser = u;
      } else {
        await db.project_members.put({
          id: uuid(),
          project_id: projectId,
          user_id: demoClient.id,
          role: 'client',
          status: 'joined',
        });
      }
    }

    const session: AuthSession = {
      userId: targetUser.id,
      role: 'client',
      name: targetUser.name,
      email: targetUser.email,
      expiresAt: addDays(new Date(), 7).toISOString(),
    };
    saveSession(session, false);
    return session;
  },

  async switchActiveRole(role: UserRole): Promise<AuthSession> {
    const current = this.getSession();
    if (!current) throw new Error('Please sign in first.');
    const user = await db.users.get(current.userId);
    if (user) {
      const roles = Array.from(new Set([...(user.roles || [user.role]), role]));
      await db.users.update(user.id, { roles });
    }
    const nextSession: AuthSession = {
      ...current,
      role,
    };
    saveSession(nextSession, false);
    return nextSession;
  },
};

function mapHttpAuthError(err: unknown): never {
  if (err instanceof HttpApiError) {
    if (err.status === 403) throw new ForbiddenError(err.message);
    if (err.status === 404) throw new NotFoundError(err.message);
    if (err.status === 429) throw new RateLimitError(err.retryAfterSeconds ?? 30);
    throw new Error(err.message);
  }
  throw err instanceof Error ? err : new Error('Authentication request failed.');
}

interface HttpAuthResponse {
  session: AuthSession;
  accessToken?: string;
  csrfToken?: string;
}

export const httpAuthAdapter: AuthApi = {
  async signUpBuilder(input) {
    return this.signUp(input);
  },

  async signUp({ name, email, password, role = 'builder', roles, keepLoggedIn = true }) {
    try {
      const res = await httpRequest<HttpAuthResponse>('/auth/register', {
        method: 'POST',
        body: { name, email, password, role, roles, keepLoggedIn },
      });
      setHttpAuthTokens(res.accessToken ?? null, res.csrfToken ?? null);
      cacheHttpSession(res.session);
      return res.session;
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  async signIn({ email, password, role, keepLoggedIn = false }) {
    try {
      const res = await httpRequest<HttpAuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password, role, keepLoggedIn },
      });
      setHttpAuthTokens(res.accessToken ?? null, res.csrfToken ?? null);
      cacheHttpSession(res.session);
      return res.session;
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  signOut() {
    clearHttpAuthTokens();
    void httpRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
  },

  getSession() {
    return readCachedHttpSession<AuthSession>();
  },

  async restoreSession(): Promise<AuthSession | null> {
    try {
      const res = await httpRequest<{ session: AuthSession }>('/auth/me');
      cacheHttpSession(res.session);
      return res.session;
    } catch {
      try {
        const refreshed = await httpRequest<HttpAuthResponse>('/auth/refresh', {
          method: 'POST',
          skipAuthRefresh: true,
        });
        setHttpAuthTokens(refreshed.accessToken ?? null, refreshed.csrfToken ?? null);
        cacheHttpSession(refreshed.session);
        return refreshed.session;
      } catch {
        clearHttpAuthTokens();
        return null;
      }
    }
  },

  async createInvite({ projectId, clientName, clientEmail }) {
    try {
      return await httpRequest<{ invite: InviteRecord; token: string }>(
        `/projects/${encodeURIComponent(projectId)}/invitations`,
        { method: 'POST', body: { clientName, clientEmail } }
      );
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  async getInvite(token) {
    try {
      return await httpRequest<InviteDetails>(`/invitations/${encodeURIComponent(token.trim())}`);
    } catch {
      return null;
    }
  },

  async acceptInvite({ token, name, password, keepLoggedIn = true }) {
    try {
      const res = await httpRequest<HttpAuthResponse & { projectId: string }>(
        `/invitations/${encodeURIComponent(token.trim())}/accept`,
        { method: 'POST', body: { name, password, keepLoggedIn } }
      );
      setHttpAuthTokens(res.accessToken ?? null, res.csrfToken ?? null);
      cacheHttpSession(res.session);
      return { session: res.session, projectId: res.projectId };
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  async listInvites(projectId) {
    try {
      return await httpRequest<
        Array<{
          id: string;
          name: string;
          email: string;
          status: 'invited' | 'joined' | 'expired' | 'removed';
          userId?: string;
        }>
      >(`/projects/${encodeURIComponent(projectId)}/invitations`);
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  async removeClientAccess(projectId, emailOrUserId) {
    try {
      await httpRequest(
        `/projects/${encodeURIComponent(projectId)}/invitations/${encodeURIComponent(emailOrUserId)}/revoke`,
        { method: 'POST' }
      );
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  async resetPasswordDemo() {
    return { canSetPassword: false };
  },

  ensureDemoSeed: async () => {},

  async loginAsDemo(role, projectId) {
    try {
      const res = await httpRequest<HttpAuthResponse>('/auth/demo-login', {
        method: 'POST',
        body: { role, projectId },
      });
      setHttpAuthTokens(res.accessToken ?? null, res.csrfToken ?? null);
      cacheHttpSession(res.session);
      return res.session;
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  async switchActiveRole(role) {
    try {
      const res = await httpRequest<HttpAuthResponse>('/auth/switch-role', {
        method: 'POST',
        body: { role },
      });
      setHttpAuthTokens(res.accessToken ?? null, res.csrfToken ?? null);
      cacheHttpSession(res.session);
      return res.session;
    } catch (err) {
      return mapHttpAuthError(err);
    }
  },

  checkRateLimit: () => 0,
};

const mode = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_MODE || 'local';
export const authApi: AuthApi = mode === 'http' ? httpAuthAdapter : localAuthAdapter;
