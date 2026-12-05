import crypto from 'node:crypto';
import argon2 from 'argon2';
import { env } from '../config/env.js';

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function hashTokenSha256(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOpaqueToken(prefix = '', bytes = 24): string {
  const random = crypto.randomBytes(bytes).toString('base64url');
  return prefix ? `${prefix}_${random}` : random;
}

export function signMediaAccessToken(mediaId: string, expiresInSeconds = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const payload = `${mediaId}.${exp}`;
  const sig = crypto
    .createHmac('sha256', env.MEDIA_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${exp}.${sig}`;
}

export function verifyMediaAccessToken(mediaId: string, token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sig] = parts;
  const exp = Number.parseInt(expStr, 10);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expectedSig = crypto
    .createHmac('sha256', env.MEDIA_SIGNING_SECRET)
    .update(`${mediaId}.${expStr}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
