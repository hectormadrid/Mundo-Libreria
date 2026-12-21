import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { exec, one } from './db.js';
import { HttpError } from './http.js';

declare module 'express-session' {
  interface SessionData {
    userId: number;
    adminId: number;
    csrfToken: string;
    /** Momento del inicio de sesión (ms). */
    loginAt: number;
  }
}

export function userId(req: Request): number | null {
  return req.session.userId ?? null;
}

export function requireUser(req: Request): number {
  const id = userId(req);
  if (id === null) throw HttpError.unauthorized();
  return id;
}

export function adminId(req: Request): number | null {
  return req.session.adminId ?? null;
}

export function requireAdmin(req: Request): number {
  const id = adminId(req);
  if (id === null) throw HttpError.forbidden();
  return id;
}

export function csrfToken(req: Request): string {
  req.session.csrfToken ??= crypto.randomBytes(32).toString('hex');
  return req.session.csrfToken;
}

/**
 * Toda petición que modifica datos debe traer el token de la sesión en la cabecera X-CSRF-Token.
 * Un sitio externo no puede leer el token ni enviar esa cabecera sin pasar por CORS.
 */
export function verifyCsrf(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const expected = req.session.csrfToken ?? '';
  const received = req.get('X-CSRF-Token') ?? '';
  const valid =
    expected !== '' &&
    expected.length === received.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  if (!valid) {
    return next(HttpError.forbidden('La sesión expiró o el token de seguridad no es válido. Recarga la página.'));
  }
  next();
}

/** Cambia el ID de sesión al iniciar o cerrar sesión (evita la fijación de sesión). */
export function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
}

// Duración máxima desde el inicio de sesión, aunque se siga usando. El panel, más corta.
const HOUR = 60 * 60 * 1000;
const USER_SESSION = 7 * 24 * HOUR;
const ADMIN_SESSION = 8 * HOUR;

export async function loginUser(req: Request, id: number) {
  await regenerateSession(req);
  req.session.userId = id;
  req.session.loginAt = Date.now();
}

export async function loginAdmin(req: Request, id: number) {
  await regenerateSession(req);
  req.session.adminId = id;
  req.session.loginAt = Date.now();
  req.session.cookie.maxAge = ADMIN_SESSION;
}

/** Pasada la duración máxima, la sesión sigue existiendo pero sin identidad. */
export function dropExpiredLogin(req: Request, _res: Response, next: NextFunction) {
  const { userId, adminId, loginAt = 0 } = req.session;
  if (userId === undefined && adminId === undefined) return next();
  if (Date.now() - loginAt > (adminId === undefined ? USER_SESSION : ADMIN_SESSION)) {
    delete req.session.userId;
    delete req.session.adminId;
    delete req.session.loginAt;
  }
  next();
}

/** El panel comprueba en cada petición que la cuenta siga existiendo. */
export async function verifyAdmin(req: Request, _res: Response, next: NextFunction) {
  const id = requireAdmin(req);
  if (!(await one('SELECT 1 FROM administradores WHERE id = $1', [id]))) {
    delete req.session.adminId;
    throw HttpError.forbidden();
  }
  next();
}

/** Cierra las sesiones abiertas de una cuenta (al cambiar la contraseña o eliminarla), salvo `exceptSid`. */
export async function closeSessions(kind: 'userId' | 'adminId', id: number, exceptSid = '') {
  await exec("DELETE FROM sesiones WHERE sess->>$1 = $2 AND sid <> $3", [kind, String(id), exceptSid]);
}

const BCRYPT_COST = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/** Hashes antiguos (de PHP o con menos vueltas): se renuevan cuando el dueño inicia sesión. */
export function needsRehash(hash: string): boolean {
  return !hash.startsWith('$2b$') || bcrypt.getRounds(hash) < BCRYPT_COST;
}

const dummyHash = hashPassword(crypto.randomBytes(16).toString('hex'));

/** Tarda lo mismo que una comprobación real: el tiempo de respuesta no revela si la cuenta existe. */
export async function fakeVerify(password: string): Promise<false> {
  await bcrypt.compare(password, await dummyHash);
  return false;
}

/** Acepta también los hashes creados por PHP ($2y$), que son equivalentes a $2b$. */
export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash.replace(/^\$2y\$/, '$2b$'));
}
