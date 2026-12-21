import type { NextFunction, Request, Response } from 'express';
import { HttpError } from './http.js';

/**
 * Límites de peticiones, en memoria: basta para un único proceso de Node.
 * Si la tienda llega a correr en varios procesos, hay que moverlos a una base compartida.
 */
const MINUTE = 60 * 1000;
const MAX_KEYS = 50_000;

interface Counter {
  times: number[];
  windowMs: number;
}
const counters = new Map<string, Counter>();

/** Una conexión doméstica IPv6 dispone de un bloque /64 completo: se cuenta como una sola dirección. */
export function clientIp(req: Request): string {
  const ip = (req.ip ?? '').replace(/^::ffff:(?=\d+\.)/i, '');
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const full = ip.includes('::') ? [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end] : start;
  return full.slice(0, 4).join(':') + '::/64';
}

function recent(key: string, windowMs: number): number[] {
  const since = Date.now() - windowMs;
  return (counters.get(key)?.times ?? []).filter((t) => t > since);
}

function prune() {
  for (const [key, counter] of counters) {
    if (recent(key, counter.windowMs).length === 0) counters.delete(key);
  }
}
setInterval(prune, 5 * MINUTE).unref();

function tooMany(message: string, times: number[], windowMs: number): HttpError {
  const seconds = Math.max(1, Math.ceil((times[0] + windowMs - Date.now()) / 1000));
  return new HttpError(429, message, { 'Retry-After': String(seconds) });
}

/** Cuenta un uso de `key` y falla con 429 si ya alcanzó el máximo de la ventana. */
export function consume(key: string, max: number, windowMs: number, message = 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.') {
  const times = recent(key, windowMs);
  if (times.length >= max) throw tooMany(message, times, windowMs);
  if (counters.size >= MAX_KEYS && !counters.has(key)) prune();
  // Ante una avalancha de claves distintas, se descarta la más antigua en vez de agotar la memoria.
  if (counters.size >= MAX_KEYS && !counters.has(key)) counters.delete(counters.keys().next().value!);
  counters.set(key, { times: [...times, Date.now()], windowMs });
}

/** Igual que `consume`, pero devuelve false en lugar de fallar. */
export function tryConsume(key: string, max: number, windowMs: number): boolean {
  try {
    consume(key, max, windowMs);
    return true;
  } catch {
    return false;
  }
}

/** Middleware: máximo de peticiones por IP en una ventana de tiempo. */
export function rateLimit(scope: string, max: number, windowMs: number) {
  return (req: Request, _res: Response, next: NextFunction) => {
    consume(`${scope}|${clientIp(req)}`, max, windowMs);
    next();
  };
}

const ATTEMPTS_WINDOW = 15 * MINUTE;
const LOCKED = 'Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo.';

/**
 * Registra un intento de contraseña ANTES de comprobarla, para que muchas peticiones simultáneas
 * no pasen todas el control. Si la contraseña es correcta, `success()` descuenta el intento.
 *  - 5 por IP y cuenta: fuerza bruta sobre una cuenta.
 *  - 30 por IP: probar una misma contraseña en muchas cuentas.
 *  - 100 por cuenta: ataque repartido entre muchas IP.
 */
export function beginAttempt(req: Request, scope: string, identifier: string) {
  const id = identifier.toLowerCase().slice(0, 254);
  const ip = clientIp(req);
  const own = `${scope}|${ip}|${id}`;
  const shared = [`${scope}-ip|${ip}`, `${scope}-cuenta|${id}`];
  consume(own, 5, ATTEMPTS_WINDOW, LOCKED);
  consume(shared[0], 30, ATTEMPTS_WINDOW, LOCKED);
  consume(shared[1], 100, ATTEMPTS_WINDOW, LOCKED);
  return {
    success() {
      counters.delete(own);
      for (const key of shared) counters.get(key)?.times.pop();
    },
  };
}

/** Solo para las pruebas automáticas. */
export function resetThrottle() {
  counters.clear();
}
