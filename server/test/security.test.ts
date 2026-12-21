/** Ataques contra la API: cada prueba intenta algo que no debe funcionar. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { Express } from 'express';
import { baseUrl, Client, mailLog, PNG, startDatabase, stopDatabase, waitForMail } from './helpers.js';

let server: Server;
let base: string;
let app: Express;
let db: typeof import('../src/db.js');
let throttle: typeof import('../src/throttle.js');

const PASS = 'Clave123!';
const ANA = { rut: '12.345.678-5', nombre: 'Ana', correo: 'ana@test.cl', telefono: '+56912345678', password: PASS };
const LUIS = { ...ANA, rut: '11.111.111-1', nombre: 'Luis', correo: 'luis@test.cl' };

async function login(correo: string, password = PASS) {
  const c = await new Client(base).start();
  const res = await c.post('/api/auth/login', { correo, password });
  assert.equal(res.status, 200, res.text);
  return c;
}

before(async () => {
  await startDatabase();
  const { createApp } = await import('../src/app.js');
  db = await import('../src/db.js');
  throttle = await import('../src/throttle.js');
  await db.exec("INSERT INTO categorias (nombre) VALUES ('Libreria')");
  await db.exec("INSERT INTO productos (nombre, categoria_id, precio, stock) VALUES ('Cuaderno', 1, 1000, 50)");
  await db.exec("UPDATE configuracion_tienda SET datos_transferencia = 'Cuenta 123', correo = 'tienda@test.cl'");
  app = createApp();
  server = app.listen(0);
  server.keepAliveTimeout = 60_000;
  base = baseUrl(server);
  const c = await new Client(base).start();
  for (const u of [ANA, LUIS]) assert.equal((await c.post('/api/auth/register', u)).status, 201);
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  app.locals.sessionStore.close();
  await db.pool.end();
  await stopDatabase();
});

describe('contraseñas y sesiones', () => {
  test('se guardan con bcrypt de costo 12 y los hashes de PHP se renuevan al entrar', async () => {
    assert.match((await db.value<string>('SELECT password_hash FROM clientes WHERE correo = $1', [ANA.correo]))!, /^\$2b\$12\$/);
    assert.match((await db.value<string>("SELECT password_hash FROM administradores WHERE usuario = 'testadmin'"))!, /^\$2y\$10\$/);
    await login('testadmin', 'Admin123!');
    assert.match((await db.value<string>("SELECT password_hash FROM administradores WHERE usuario = 'testadmin'"))!, /^\$2b\$12\$/);
    await login('testadmin', 'Admin123!');
  });

  test('el identificador de sesión cambia al entrar y la cookie es HttpOnly y SameSite', async () => {
    const c = await new Client(base).start();
    const anonima = c.cookie;
    await c.post('/api/auth/login', { correo: ANA.correo, password: PASS });
    assert.notEqual(c.cookie, anonima);
    const res = await fetch(`${base}/api/auth/session`);
    assert.match(res.headers.get('set-cookie')!, /HttpOnly/);
    assert.match(res.headers.get('set-cookie')!, /SameSite=Lax/);
  });

  test('una cookie alterada no da acceso', async () => {
    const c = await login(ANA.correo);
    c.cookie = c.cookie.slice(0, -4) + 'AAAA';
    assert.equal((await c.get('/api/profile')).status, 401);
  });

  test('una sesión caduca aunque se siga usando', async () => {
    const c = await login(LUIS.correo);
    assert.equal((await c.get('/api/profile')).status, 200);
    await db.exec(`UPDATE sesiones SET sess = jsonb_set(sess::jsonb, '{loginAt}', '1')::json WHERE sess->>'userId' IS NOT NULL`);
    assert.equal((await c.get('/api/profile')).status, 401);
  });

  test('cambiar la contraseña cierra las demás sesiones', async () => {
    const [una, otra] = [await login(LUIS.correo), await login(LUIS.correo)];
    assert.equal((await una.put('/api/profile/password', { actual: PASS, nueva: 'Otra1234!' })).status, 200);
    assert.equal((await una.get('/api/profile')).status, 200, 'la propia sigue abierta');
    assert.equal((await otra.get('/api/profile')).status, 401);
    assert.equal((await una.put('/api/profile/password', { actual: 'Otra1234!', nueva: PASS })).status, 200);
  });

  test('un administrador cambia su contraseña; al eliminarlo pierde el acceso de inmediato', async () => {
    const jefe = await login('testadmin', 'Admin123!');
    const alta = await jefe.post('/api/admin/admins', { nombre: 'temporal', password: PASS });
    const temporal = await login('temporal');
    assert.equal((await temporal.put('/api/admin/password', { actual: 'mala', nueva: 'Otra1234!' })).status, 400);
    assert.equal((await temporal.put('/api/admin/password', { actual: PASS, nueva: 'Otra1234!' })).status, 200);
    assert.equal((await temporal.get('/api/admin/orders')).status, 200);
    assert.equal((await jefe.delete(`/api/admin/admins/${alta.body.data.id}`)).status, 200);
    assert.equal((await temporal.get('/api/admin/orders')).status, 403);
  });
});

describe('límites de peticiones', () => {
  test('50 intentos simultáneos no saltan el máximo de 5', async () => {
    throttle.resetThrottle();
    const c = await new Client(base).start();
    const codes = await Promise.all(Array.from({ length: 50 }, () => c.post('/api/auth/login', { correo: ANA.correo, password: 'mala' }).then((r) => r.status)));
    assert.equal(codes.filter((s) => s === 401).length, 5);
    assert.equal(codes.filter((s) => s === 429).length, 45);
    throttle.resetThrottle();
  });

  test('probar una contraseña en muchas cuentas se bloquea por IP', async () => {
    const c = await new Client(base).start();
    const codes = [];
    for (let i = 0; i < 32; i++) codes.push((await c.post('/api/auth/login', { correo: `u${i}@x.cl`, password: 'x' })).status);
    assert.deepEqual([codes[29], codes[30], codes[31]], [401, 429, 429]);
    throttle.resetThrottle();
  });

  test('el límite general responde 429 con Retry-After', () => {
    const next = () => undefined;
    const limit = throttle.rateLimit('prueba', 3, 60_000);
    const req = { ip: '9.9.9.9' } as never;
    for (let i = 0; i < 3; i++) limit(req, {} as never, next);
    assert.throws(() => limit(req, {} as never, next), (e: { status: number; headers: Record<string, string> }) => e.status === 429 && Number(e.headers['Retry-After']) > 0);
    assert.equal(throttle.clientIp({ ip: '2001:db8:1:2:aaaa::1' } as never), throttle.clientIp({ ip: '2001:db8:1:2:bbbb::9' } as never));
  });
});

describe('CSRF, CORS y cabeceras', () => {
  test('rechaza peticiones sin token, con token ajeno o desde otro sitio', async () => {
    const ana = await login(ANA.correo);
    const luis = await login(LUIS.correo);
    assert.equal((await ana.request('DELETE', '/api/cart', undefined, { csrf: false })).status, 403);
    ana.csrf = luis.csrf;
    assert.equal((await ana.delete('/api/cart')).status, 403);
    const evil = await fetch(`${base}/api/cart`, { method: 'DELETE', headers: { Cookie: luis.cookie, 'X-CSRF-Token': luis.csrf, Origin: 'https://sitio-malo.com' } });
    assert.equal(evil.status, 403);
  });

  test('no autoriza a ningún otro origen y envía las cabeceras de seguridad', async () => {
    for (const [method, url] of [['GET', '/api/products'], ['OPTIONS', '/api/orders'], ['GET', '/']]) {
      const res = await fetch(base + url, { method, headers: { Origin: 'https://sitio-malo.com' } });
      assert.equal(res.headers.get('access-control-allow-origin'), null);
      assert.match(res.headers.get('content-security-policy')!, /script-src 'self';/);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('x-powered-by'), null);
    }
  });
});

describe('inyección y validación', () => {
  test('los intentos de inyección SQL se tratan como texto', async () => {
    const c = await new Client(base).start();
    for (const p of ["' OR 1=1 --", "'; DROP TABLE clientes; --", "' UNION SELECT password_hash FROM clientes --"]) {
      const q = encodeURIComponent(p);
      assert.equal((await c.get(`/api/products?q=${q}`)).body.data.total, 0);
      assert.equal((await c.get(`/api/products?categoria=${q}`)).body.data.total, 0);
      assert.equal((await c.get(`/api/products?orden=${q}&familia=${q}&page=${q}`)).status, 200);
      assert.equal((await c.post('/api/auth/login', { correo: p, password: p })).status, 401);
    }
    assert.equal(await db.value('SELECT count(*) FROM clientes'), 2);
    throttle.resetThrottle();
  });

  test('datos fuera de rango o con tipos raros nunca provocan un error 500', async () => {
    const c = await login(ANA.correo);
    const casos = await Promise.all([
      c.get('/api/products/99999999999999'),
      c.get('/api/products?page=1e300&limite=-5&familia=1.5&precio_min=9e99&ids=99999999999'),
      c.get('/api/products?q=%00&q[]=x&categoria[a]=1'),
      c.post('/api/cart/items', { productId: 99999999999, cantidad: 1 }),
      c.post('/api/cart/items', { productId: 1, cantidad: 99999999999 }),
      c.post('/api/auth/login', { correo: { $ne: null }, password: ['x'] }),
      c.put('/api/profile', { nombre: 'A\u0000na', direccion: 'x'.repeat(5000) }),
      c.post('/api/orders', { nombre: [], correo: {}, metodoPago: null }),
    ]);
    for (const r of casos) assert.ok(r.status < 500, `${r.status} ${r.text}`);
    const roto = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":' });
    assert.equal(roto.status, 400);
  });

  test('un correo con destinatarios extra no es válido', async () => {
    const c = await new Client(base).start();
    for (const correo of ['a@b.cl,otro', 'x<y@z.cl', '"a"@b.cl', 'a@b', 'a;b@c.cl']) {
      assert.equal((await c.post('/api/auth/forgot-password', { correo })).status, 400, correo);
    }
  });

  test('el HTML de un mensaje llega escapado al correo', async () => {
    const c = await new Client(base).start();
    await c.post('/api/contact', { nombre: '<script>alert(1)</script>', correo: 'x@y.cl', mensaje: '<img src=x onerror=alert(1)>' });
    const log = await waitForMail(/Nuevo mensaje/);
    const cuerpo = log.slice(log.lastIndexOf('CONTENIDO:'));
    assert.ok(!cuerpo.includes('<script>alert') && !cuerpo.includes('<img src=x'));
  });
});

describe('permisos y datos expuestos', () => {
  test('el panel exige administrador en todas sus rutas', async () => {
    const [anon, cliente] = [await new Client(base).start(), await login(ANA.correo)];
    for (const url of ['products', 'orders', 'users', 'admins', 'categories', 'families', 'dashboard', 'counts']) {
      assert.equal((await anon.get(`/api/admin/${url}`)).status, 403, url);
      assert.equal((await cliente.get(`/api/admin/${url}`)).status, 403, url);
    }
    assert.equal((await cliente.post('/api/admin/admins', { nombre: 'yo', password: PASS })).status, 403);
    assert.equal((await cliente.put('/api/admin/settings', { horarios: [] })).status, 403);
  });

  test('los datos bancarios solo se entregan con sesión iniciada', async () => {
    assert.equal((await new Client(base).get('/api/settings')).body.data.datosTransferencia, null);
    assert.equal((await (await login(ANA.correo)).get('/api/settings')).body.data.datosTransferencia, 'Cuenta 123');
  });

  test('los archivos ocultos y las rutas con ".." no se sirven', async () => {
    for (const url of ['/.env', '/.git/config', '/%2eenv', '/static/../.env', '/static/%2e%2e/%2e%2e/.env', '/..%5c.env', '/uploads/.htaccess']) {
      const res = await fetch(base + url);
      assert.equal(res.status, 404, url);
    }
    assert.equal((await fetch(`${base}/%E0%A4%A`)).status, 400);
  });
});

describe('precios y pagos', () => {
  test('el precio enviado por el navegador no cambia lo que se cobra', async () => {
    const c = await login(ANA.correo);
    const pedido = { nombre: 'Ana', correo: ANA.correo, metodoPago: 'transferencia' };
    await c.post('/api/cart/items', { productId: 1, cantidad: 2, precio: 1, subtotal: 1 });
    assert.equal((await c.post('/api/orders', { ...pedido, total: 2 })).status, 409, 'total manipulado');
    const ok = await c.post('/api/orders', { ...pedido, estado: 'pagado', precio: 1, items: [{ id: 1, precio: 1 }] });
    assert.equal(ok.status, 201, ok.text);
    const detalle = (await c.get(`/api/orders/${ok.body.data.id}`)).body.data;
    assert.deepEqual([detalle.total, detalle.estado], [2000, 'pendiente']);
    assert.equal((await (await login(LUIS.correo)).get(`/api/orders/${ok.body.data.id}`)).status, 404, 'pedido ajeno');
  });

  test('no admite cantidades negativas ni superiores al stock', async () => {
    const c = await login(ANA.correo);
    for (const cantidad of [-5, 0, 'x', 1.5, 99999999999]) assert.equal((await c.post('/api/cart/items', { productId: 1, cantidad })).status, 400, String(cantidad));
    await c.post('/api/cart/items', { productId: 1, cantidad: 1 });
    assert.equal((await c.patch('/api/cart/items/1', { cantidad: -1 })).status, 400);
    assert.equal((await c.patch('/api/cart/items/1', { cantidad: 9999 })).status, 409);
  });
});

describe('enlaces para recuperar la contraseña', () => {
  const ultimoToken = () => [...mailLog().matchAll(/token=([a-f0-9]{64})/g)].pop()?.[1];
  const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

  test('se guardan con hash, vencen, sirven una vez y cierran las sesiones', async () => {
    const c = await new Client(base).start();
    const abierta = await login(ANA.correo);
    await c.post('/api/auth/forgot-password', { correo: ANA.correo });
    await waitForMail(/restablecer\?token=/);
    const token = ultimoToken()!;
    assert.equal(await db.value('SELECT reset_token_hash FROM clientes WHERE correo = $1', [ANA.correo]), sha(token));

    await db.exec("UPDATE clientes SET reset_token_expira = now() - interval '1 second' WHERE correo = $1", [ANA.correo]);
    assert.equal((await c.post('/api/auth/reset-password', { token, password: 'Nueva123!' })).status, 400, 'vencido');

    await db.exec("UPDATE clientes SET reset_token_expira = now() + interval '1 hour' WHERE correo = $1", [ANA.correo]);
    const codes = await Promise.all([1, 2, 3].map(() => c.post('/api/auth/reset-password', { token, password: PASS }).then((r) => r.status)));
    assert.equal(codes.filter((s) => s === 200).length, 1, 'un solo uso aunque lleguen a la vez');
    assert.equal((await abierta.get('/api/profile')).status, 401);
  });

  test('responde igual exista o no la cuenta y no bombardea la bandeja', async () => {
    throttle.resetThrottle();
    const c = await new Client(base).start();
    const contar = () => [...mailLog().matchAll(/ASUNTO: Recuperaci/g)].length;
    const antes = contar();
    const respuestas = [];
    for (let i = 0; i < 5; i++) respuestas.push(await c.post('/api/auth/forgot-password', { correo: LUIS.correo }));
    assert.equal((await c.post('/api/auth/forgot-password', { correo: LUIS.correo })).status, 429);
    throttle.resetThrottle();
    const inexistente = await c.post('/api/auth/forgot-password', { correo: 'nadie@x.cl' });
    assert.equal(inexistente.text, respuestas[0].text);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(contar() - antes, 3);
  });
});

describe('archivos subidos', () => {
  test('rechaza lo que no es una imagen, lo que pesa de más y los campos en exceso', async () => {
    const admin = await login('testadmin', 'Admin123!');
    const form = (blob: Blob, name: string, extra = 0) => {
      const f = new FormData();
      for (const [k, v] of Object.entries({ nombre: 'X', precio: '10', stock: '1', idCategoria: '1' })) f.set(k, v);
      for (let i = 0; i < extra; i++) f.set(`c${i}`, 'x');
      f.set('imagen', blob, name);
      return f;
    };
    const svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'], { type: 'image/png' });
    assert.equal((await admin.post('/api/admin/products', form(svg, 'foto.png'))).status, 400);
    assert.equal((await admin.post('/api/admin/products', form(new Blob(['<?php system(1);']), 'x.jpg'))).status, 400);
    assert.equal((await admin.post('/api/admin/products', form(new Blob([PNG, Buffer.alloc(2 * 1024 * 1024)]), 'x.png'))).status, 400);
    assert.equal((await admin.post('/api/admin/products', form(new Blob([PNG]), 'x.png', 40))).status, 400);
    const ok = await admin.post('/api/admin/products', form(new Blob([PNG]), '../../../shell.php'));
    assert.match(ok.body.data.imagen, /^\/uploads\/productos\/producto_\d+_[a-f0-9]{16}\.png$/);
  });
});
