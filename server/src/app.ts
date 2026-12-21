import fs from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import multer from 'multer';
import { config } from './config.js';
import { isInvalidData, isUniqueViolation, pool } from './db.js';
import { HttpError } from './http.js';
import { dropExpiredLogin, verifyCsrf } from './auth.js';
import { blockHiddenFiles, forceHttps, sameOriginOnly, securityHeaders } from './security.js';
import { rateLimit } from './throttle.js';
import { authRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { cartRouter } from './routes/cart.js';
import { accountRouter } from './routes/account.js';
import { adminRouter } from './routes/admin.js';
import { settingsRouter } from './routes/settings.js';

const PgStore = connectPgSimple(session);

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', /^\d+$/.test(config.trustProxy) ? Number(config.trustProxy) : config.trustProxy);

  app.use(securityHeaders, forceHttps, blockHiddenFiles);

  // Las sesiones se guardan en la tabla `sesiones` (database/schema.sql) y sobreviven a reinicios.
  const sessionStore = new PgStore({ pool, tableName: 'sesiones', pruneSessionInterval: 15 * 60 });
  app.locals.sessionStore = sessionStore;

  // ------------------------------------------------------------------ API
  const api = express.Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // Antes de leer el cuerpo o tocar la base, para que una avalancha cueste poco.
  api.use(rateLimit('api', config.rateLimitPerMinute, 60_000), sameOriginOnly);
  api.use(express.json({ limit: '100kb' }));
  api.use(
    session({
      // El prefijo __Host- obliga al navegador a exigir HTTPS y a no compartir la cookie con subdominios.
      name: config.isProduction ? '__Host-mundo_libreria_sid' : 'mundo_libreria_sid',
      secret: config.sessionSecret,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'lax', secure: config.isProduction ? true : 'auto', path: '/', maxAge: 1000 * 60 * 60 * 24 * 7 },
    }),
  );
  api.use(dropExpiredLogin, verifyCsrf);
  api.use(authRouter, catalogRouter, cartRouter, accountRouter, settingsRouter);
  api.use('/admin', adminRouter);
  api.use((_req, _res, next) => next(HttpError.notFound('Ruta no encontrada.')));

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof HttpError) {
      res.status(error.status).set(error.headers).json({ error: error.message });
    } else if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'La imagen supera el límite de 2MB.' : 'No se pudo procesar el archivo enviado.';
      res.status(400).json({ error: message });
    } else if (isUniqueViolation(error)) {
      res.status(409).json({ error: 'Ya existe un registro con esos datos.' });
    } else if (isInvalidData(error) || (typeof error?.status === 'number' && error.status >= 400 && error.status < 500)) {
      // Datos que la base rechaza (fuera de rango, muy largos...) o un cuerpo ilegible: culpa de la petición.
      res.status(400).json({ error: 'El cuerpo de la petición no es válido.' });
    } else {
      console.error('Error en la API:', error);
      res.status(500).json({ error: 'Ocurrió un error en el servidor. Inténtalo de nuevo más tarde.' });
    }
  };
  api.use(errorHandler);
  app.use('/api', api);

  // ------------------------------------------------------- Archivos y React
  const publicDir = config.publicDir;
  app.use('/static', express.static(path.join(publicDir, 'static'), { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(publicDir, { index: false, maxAge: '1h' }));

  // Cualquier otra ruta (/producto/5, /admin/pedidos...) la resuelve React.
  const indexHtml = path.join(publicDir, 'index.html');
  app.get('/{*path}', (_req, res) => {
    if (!fs.existsSync(indexHtml)) {
      res.status(503).type('text').send('Falta compilar el frontend: ejecuta "npm run build" en la carpeta frontend.');
      return;
    }
    res.set('Cache-Control', 'no-cache').sendFile(indexHtml);
  });

  // Fuera de la API tampoco se muestran detalles internos de un error.
  const pageErrorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = typeof error?.status === 'number' ? error.status : 500;
    if (status >= 500) console.error('Error al servir la página:', error);
    res.status(status).type('text').send(status === 404 ? 'No encontrado.' : 'No se pudo procesar la solicitud.');
  };
  app.use(pageErrorHandler);

  return app;
}
