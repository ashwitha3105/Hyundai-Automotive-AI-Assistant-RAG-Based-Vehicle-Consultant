import path from 'node:path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { config } from './config.ts';
import { getDb } from './db.ts';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  created_at: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim().toLowerCase());
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAccessToken(userId: number, email: string): string {
  return jwt.sign({ sub: userId, email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): { sub: number; email: string } {
  const decoded = jwt.verify(token, config.jwtSecret) as unknown as { sub: number | string; email: string };
  return { sub: Number(decoded.sub), email: String(decoded.email) };
}

export function resolveConfinedUploadPath(storedFilename: string): string {
  const baseName = path.basename(storedFilename);
  const resolved = path.resolve(config.uploadDir, baseName);
  if (!resolved.startsWith(config.uploadDir + path.sep)) {
    throw new Error('Unsafe file path rejected.');
  }
  return resolved;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ detail: 'Invalid authentication token.' });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const db = getDb();
    const row = db
      .prepare('SELECT id, full_name, email, created_at FROM users WHERE id = ?')
      .get(payload.sub) as AuthUser | undefined;

    if (!row) {
      res.status(401).json({ detail: 'Account not found or session expired.' });
      return;
    }

    req.user = row;
    next();
  } catch (err) {
    const message = err instanceof jwt.TokenExpiredError
      ? 'Session expired. Please sign in again.'
      : 'Invalid authentication token.';
    res.status(401).json({ detail: message });
  }
}
