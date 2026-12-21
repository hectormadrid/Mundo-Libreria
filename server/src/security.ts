import type { NextFunction, Request, Response } from 'express';
import { config } from './config.js';
import { HttpError } from './http.js';

const origin = (url: string) => (url ? new URL(url).origin : '');

/** Política de contenido: el navegador solo ejecuta scripts de la propia tienda, aunque se colara HTML ajeno. */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  // SweetAlert2 inserta una etiqueta <style>; los estilos no ejecutan código.
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${origin(config.supabase.url)}`.trim(),
  "font-src 'self' data:",
  "connect-src 'self'",
  // Mapa de la página de contacto.
  'frame-src https://www.google.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(config.isProduction ? ['upgrade-insecure-requests'] : []),
].join('; ');

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.set({
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  if (config.isProduction) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}

/** En producción todo va por HTTPS. Se redirige a APP_URL, nunca al Host que envía el visitante. */
export function forceHttps(req: Request, res: Response, next: NextFunction) {
  if (!config.isProduction || req.secure) return next();
  if (req.method === 'GET' || req.method === 'HEAD') return res.redirect(308, origin(config.appUrl) + req.originalUrl);
  res.status(403).json({ error: 'Esta tienda solo acepta conexiones seguras (HTTPS).' });
}

/** Archivos ocultos (.env, .git...) nunca se sirven ni se responden con la app. */
export function blockHiddenFiles(req: Request, res: Response, next: NextFunction) {
  let path = req.path;
  try {
    path = decodeURIComponent(path);
  } catch {
    return res.status(400).type('text').send('Dirección no válida.');
  }
  if (/[\\/]\.(?!well-known\/)/.test(path)) return res.status(404).type('text').send('No encontrado.');
  next();
}

/**
 * CORS: la API no envía ninguna cabecera Access-Control-Allow-*, así que otros sitios no pueden leerla.
 * Además se rechazan las peticiones que modifican datos si vienen de otro origen.
 */
export function sameOriginOnly(req: Request, _res: Response, next: NextFunction) {
  const from = req.get('Origin');
  if (!from || ['GET', 'HEAD'].includes(req.method)) return next();
  const allowed = [origin(config.appUrl), `${req.protocol}://${req.get('host')}`];
  // En desarrollo, Vite sirve el frontend desde otro puerto local.
  const localDev = !config.isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from);
  if (allowed.includes(from) || localDev) return next();
  next(HttpError.forbidden('Origen no permitido.'));
}
