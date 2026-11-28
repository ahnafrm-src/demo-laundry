import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export type UserRole = 'owner' | 'demo' | 'kasir';

export interface SessionUser {
  id: number;
  username: string;
  name: string;
  role: UserRole;
}

const COOKIE_NAME = 'laundry_session';
let devFallbackSecret: string | null = null;

export function assertProductionAuthConfig(): void {
  if (process.env.NODE_ENV === 'production') {
    const s = process.env.SESSION_SECRET || '';
    if (s.length < 32) {
      throw new Error('SESSION_SECRET wajib diset minimal 32 karakter saat NODE_ENV=production');
    }
  }
}

function getSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET wajib diset minimal 32 karakter saat NODE_ENV=production');
  }
  if (!devFallbackSecret) {
    devFallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return devFallbackSecret;
}

export function signSession(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + 7 * 24 * 3600_000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    if (!parsed.id || !parsed.username || !parsed.role) return null;
    return { id: parsed.id, username: parsed.username, name: parsed.name, role: parsed.role };
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        result[k] = decodeURIComponent(v);
      } catch {
        result[k] = v;
      }
    }
  }
  return result;
}

export function setSessionCookie(req: Request, res: Response, user: SessionUser): void {
  const token = signSession(user);
  const isHttps =
    req.secure || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true' || isHttps,
    maxAge: 7 * 24 * 3600_000,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

export function getUserFromRequest(req: Request): SessionUser | null {
  const cookies = parseCookies(req.headers.cookie);
  return verifySession(cookies[COOKIE_NAME]);
}

export type AuthenticatedRequest = Request & { user: SessionUser };

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Silakan login terlebih dahulu' });
    return;
  }
  (req as AuthenticatedRequest).user = user;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as Partial<AuthenticatedRequest>).user ?? getUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      return;
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({ error: 'Akses khusus Owner' });
      return;
    }
    next();
  };
}
