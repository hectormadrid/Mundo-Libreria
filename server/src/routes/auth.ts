import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { exec, one } from '../db.js';
import { frontendUrl, HttpError, rawString, send, str } from '../http.js';
import {
  adminId,
  closeSessions,
  csrfToken,
  fakeVerify,
  hashPassword,
  loginAdmin,
  loginUser,
  needsRehash,
  regenerateSession,
  userId,
  verifyPassword,
} from '../auth.js';
import { beginAttempt, clientIp, consume, rateLimit, tryConsume } from '../throttle.js';
import { isEmail, isPhone, isRut, isStrongPassword, PASSWORD_RULE } from '../validation.js';
import { passwordResetTemplate, sendMail, welcomeTemplate } from '../mail.js';

export const authRouter = Router();

/** Estado de la sesión actual y token CSRF para las siguientes peticiones. */
async function sessionPayload(req: Request) {
  let user = null;
  const uid = userId(req);
  if (uid !== null) {
    user = await one('SELECT id, nombre, correo FROM clientes WHERE id = $1', [uid]);
    if (!user) delete req.session.userId;
  }

  let admin = null;
  const aid = adminId(req);
  if (aid !== null) {
    admin = await one('SELECT id, usuario AS nombre FROM administradores WHERE id = $1', [aid]);
    if (!admin) delete req.session.adminId;
  }

  return { user, admin, csrfToken: csrfToken(req) };
}

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

authRouter.get('/auth/session', async (req, res) => {
  send(res, await sessionPayload(req));
});

/**
 * Inicio de sesión único: el campo `correo` acepta el correo de un cliente o el usuario
 * de un administrador. Así el panel no necesita una página de acceso propia.
 */
authRouter.post('/auth/login', async (req, res) => {
  const identificador = str(req, 'correo');
  const password = rawString(req, 'password');
  if (!identificador || password === '') {
    throw HttpError.badRequest('Ingresa tu correo y tu contraseña.');
  }

  const attempt = beginAttempt(req, 'login', identificador);

  const cliente = await one('SELECT id, password_hash FROM clientes WHERE lower(correo) = lower($1)', [identificador]);
  if (cliente && (await verifyPassword(password, cliente.password_hash))) {
    attempt.success();
    if (needsRehash(cliente.password_hash)) await exec('UPDATE clientes SET password_hash = $1 WHERE id = $2', [await hashPassword(password), cliente.id]);
    await loginUser(req, cliente.id);
    return send(res, await sessionPayload(req));
  }

  const admin = await one('SELECT id, password_hash FROM administradores WHERE lower(usuario) = lower($1)', [identificador]);
  if (admin && (await verifyPassword(password, admin.password_hash))) {
    attempt.success();
    if (needsRehash(admin.password_hash)) await exec('UPDATE administradores SET password_hash = $1 WHERE id = $2', [await hashPassword(password), admin.id]);
    await loginAdmin(req, admin.id);
    return send(res, await sessionPayload(req));
  }

  if (!cliente && !admin) await fakeVerify(password);
  throw HttpError.unauthorized('Credenciales incorrectas.');
});

authRouter.post('/auth/register', rateLimit('registro', 20, 60 * 60_000), async (req, res) => {
  const rut = str(req, 'rut');
  const nombre = str(req, 'nombre');
  const correo = str(req, 'correo');
  const telefono = str(req, 'telefono');
  const password = rawString(req, 'password');

  if (!rut || !nombre || !correo || !telefono || !password) throw HttpError.badRequest('Completa todos los campos.');
  if (nombre.length > 100) throw HttpError.badRequest('El nombre no puede superar los 100 caracteres.');
  if (!isEmail(correo)) throw HttpError.badRequest('El formato de correo no es válido.');
  if (!isRut(rut)) throw HttpError.badRequest('El formato de RUT no es válido.');
  if (!isPhone(telefono)) throw HttpError.badRequest('El formato de teléfono no es válido.');
  if (!isStrongPassword(password)) throw HttpError.badRequest(PASSWORD_RULE);
  if (await one('SELECT id FROM clientes WHERE lower(correo) = lower($1) OR rut = $2', [correo, rut])) {
    throw HttpError.conflict('El correo o el RUT ya están registrados.');
  }

  await exec('INSERT INTO clientes (rut, nombre, correo, telefono, password_hash) VALUES ($1, $2, $3, $4, $5)', [
    rut,
    nombre,
    correo,
    telefono,
    await hashPassword(password),
  ]);

  sendMail(correo, '¡Bienvenido a Mundo Librería!', welcomeTemplate(nombre, frontendUrl(req, ''))).catch((error) =>
    console.error('Error al enviar correo de bienvenida:', error),
  );

  send(res, { message: '¡Registro exitoso! Ya puedes iniciar sesión.' }, 201);
});

authRouter.post('/auth/logout', async (req, res) => {
  await regenerateSession(req);
  send(res, { user: null, admin: null, csrfToken: csrfToken(req) });
});

authRouter.post('/auth/forgot-password', async (req, res) => {
  const correo = str(req, 'correo');
  if (!isEmail(correo)) throw HttpError.badRequest('Ingresa una dirección de correo electrónico válida.');

  consume(`recuperar|${clientIp(req)}`, 5, 15 * 60_000);

  // Mismo mensaje exista o no la cuenta, para no revelar qué correos están registrados.
  const message = 'Si tu correo está registrado, recibirás un enlace de recuperación en unos minutos.';
  const cliente = await one('SELECT id, correo FROM clientes WHERE lower(correo) = lower($1)', [correo]);

  // Máximo 3 correos por hora a una misma cuenta, sin avisar, para no llenarle la bandeja a nadie.
  if (cliente && tryConsume(`recuperar-cuenta|${cliente.id}`, 3, 60 * 60_000)) {
    const token = crypto.randomBytes(32).toString('hex');
    await exec("UPDATE clientes SET reset_token_hash = $1, reset_token_expira = now() + interval '1 hour' WHERE id = $2", [
      sha256(token),
      cliente.id,
    ]);
    // Sin esperar el envío: el tiempo de respuesta tampoco debe revelar si la cuenta existe.
    sendMail(cliente.correo, 'Recuperación de Contraseña - Mundo Librería', passwordResetTemplate(frontendUrl(req, `restablecer?token=${token}`))).catch(
      (error) => console.error('Error al enviar el correo de recuperación:', error),
    );
  }

  send(res, { message });
});

async function findClientByResetToken(token: string) {
  if (!token) throw HttpError.badRequest('No se proporcionó un token de recuperación.');
  const cliente = await one('SELECT id, reset_token_expira < now() AS expirado FROM clientes WHERE reset_token_hash = $1', [sha256(token)]);
  if (!cliente) throw HttpError.badRequest('El enlace de recuperación no es válido o ya fue utilizado.');
  if (cliente.expirado) throw HttpError.badRequest('El enlace de recuperación expiró. Solicita uno nuevo.');
  return cliente;
}

authRouter.use('/auth/reset-password', rateLimit('restablecer', 30, 15 * 60_000));

authRouter.post('/auth/reset-password/validate', async (req, res) => {
  await findClientByResetToken(str(req, 'token'));
  send(res, { valid: true });
});

authRouter.post('/auth/reset-password', async (req, res) => {
  const token = str(req, 'token');
  const cliente = await findClientByResetToken(token);
  const password = rawString(req, 'password');
  if (!isStrongPassword(password)) throw HttpError.badRequest(PASSWORD_RULE);

  // El token se comprueba de nuevo en el mismo UPDATE: dos peticiones simultáneas no pueden usarlo dos veces.
  const actualizados = await exec(
    `UPDATE clientes SET password_hash = $1, reset_token_hash = NULL, reset_token_expira = NULL
     WHERE reset_token_hash = $2 AND reset_token_expira > now()`,
    [await hashPassword(password), sha256(token)],
  );
  if (actualizados === 0) throw HttpError.badRequest('El enlace de recuperación no es válido o ya fue utilizado.');
  // Si alguien más había entrado a la cuenta, pierde el acceso.
  await closeSessions('userId', cliente.id);
  send(res, { message: '¡Tu contraseña ha sido actualizada con éxito!' });
});
