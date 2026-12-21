/** El servidor en modo producción: HTTPS, cookies, pagos, errores y variables de entorno. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { Express } from 'express';
import { baseUrl, Client, startDatabase, stopDatabase } from './helpers.js';

const PROD = { NODE_ENV: 'production', APP_URL: 'https://tienda.test', SESSION_SECRET: 'k3J9xQ7vLm2Zp8Rt5Wc1Yb6Nd4Hf0GsA', TRUST_PROXY: '1', RATE_LIMIT_PER_MINUTE: '60' };
const HTTPS = { 'X-Forwarded-Proto': 'https' };
const USER = { rut: '12.345.678-5', nombre: 'Ana', correo: 'ana@test.cl', telefono: '+56912345678', password: 'Clave123!' };

let server: Server;
let base: string;
let app: Express;
let db: typeof import('../src/db.js');

before(async () => {
  await startDatabase(PROD);
  const { createApp } = await import('../src/app.js');
  db = await import('../src/db.js');
  await db.exec("INSERT INTO productos (nombre, precio, stock) VALUES ('Cuaderno', 1000, 5)");
  app = createApp();
  server = app.listen(0);
  server.keepAliveTimeout = 60_000;
  base = baseUrl(server);
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  app.locals.sessionStore.close();
  await db.pool.end();
  await stopDatabase();
});

test('fuerza HTTPS sin confiar en el Host que envía el visitante', async () => {
  const res = await fetch(`${base}/catalogo?q=1`, { redirect: 'manual', headers: { 'X-Forwarded-Host': 'malo.com' } });
  assert.equal(res.status, 308);
  assert.equal(res.headers.get('location'), 'https://tienda.test/catalogo?q=1');
  assert.equal((await fetch(`${base}/api/auth/login`, { method: 'POST' })).status, 403);
  const seguro = await fetch(base, { headers: HTTPS });
  assert.equal(seguro.status, 200);
  assert.match(seguro.headers.get('strict-transport-security')!, /max-age=31536000/);
});

test('la cookie de sesión es Secure, HttpOnly y __Host-', async () => {
  const cookie = (await fetch(`${base}/api/auth/session`, { headers: HTTPS })).headers.get('set-cookie')!;
  assert.match(cookie, /^__Host-mundo_libreria_sid=/);
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/']) assert.ok(cookie.includes(flag), flag);
  assert.ok(!/Domain=/i.test(cookie));
});

test('no acepta el pago simulado con tarjeta ni escribe correos en disco', async () => {
  const c = await new Client(base, HTTPS).start();
  assert.equal((await c.post('/api/auth/register', USER)).status, 201);
  assert.equal((await c.post('/api/auth/login', USER)).status, 200);
  assert.deepEqual((await c.get('/api/settings')).body.data.mediosPago, ['transferencia', 'efectivo']);
  await c.post('/api/cart/items', { productId: 1, cantidad: 1 });
  assert.equal((await c.post('/api/orders', { nombre: 'Ana', correo: USER.correo, metodoPago: 'tarjeta' })).status, 400);
  assert.equal((await c.post('/api/orders', { nombre: 'Ana', correo: USER.correo, metodoPago: 'efectivo', total: 1000 })).status, 201);
  await c.post('/api/auth/forgot-password', { correo: USER.correo });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(fs.existsSync(process.env.MAIL_LOG_PATH!), false);
});

test('un error interno no revela detalles', async () => {
  const original = db.pool.query;
  db.pool.query = (() => Promise.reject(new Error('clave secreta en postgres://u:p@h'))) as never;
  const res = await fetch(`${base}/api/categories`, { headers: HTTPS });
  const text = await res.text();
  db.pool.query = original;
  assert.equal(res.status, 500);
  assert.ok(!/secreta|postgres|at .*\.ts/.test(text), text);
});

test('el límite general por IP corta la avalancha', async () => {
  const codes = await Promise.all(Array.from({ length: 80 }, () => fetch(`${base}/api/categories`, { headers: { ...HTTPS, 'X-Forwarded-For': '7.7.7.7' } }).then((r) => r.status)));
  assert.deepEqual([codes.filter((s) => s === 200).length, codes.filter((s) => s === 429).length], [60, 20]);
});

test('no arranca en producción con una configuración insegura', () => {
  const check = (env: Record<string, string>) =>
    spawnSync(process.execPath, ['--import', 'tsx', '-e', "await import('./src/config.ts')", '--input-type=module'], {
      cwd: path.resolve(import.meta.dirname, '..'),
      env: { ...process.env, ...PROD, ...env },
      encoding: 'utf8',
    }).status;
  assert.equal(check({}), 0);
  assert.equal(check({ SESSION_SECRET: 'corta' }), 1);
  assert.equal(check({ APP_URL: 'http://tienda.test' }), 1);
  assert.equal(check({ NODE_ENV: '', APP_URL: '' }), 1, 'sin NODE_ENV se aplican las reglas de producción');
});
