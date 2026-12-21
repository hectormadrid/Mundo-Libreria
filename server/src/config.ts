import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
// server/src o server/dist → raíz del proyecto
export const ROOT_DIR = path.resolve(here, '..', '..');

dotenv.config({ path: process.env.ENV_FILE ?? path.join(ROOT_DIR, '.env'), quiet: true });

const env = (key: string, fallback = '') => process.env[key]?.trim() || fallback;

// Seguro por defecto: si NODE_ENV falta o tiene otro valor, se aplican las reglas de producción.
const isProduction = !['development', 'test'].includes(env('NODE_ENV'));
if (isProduction) process.env.NODE_ENV = 'production';

const sessionSecret = env('SESSION_SECRET');
const appUrl = env('APP_URL');
const smtpUser = env('SMTP_USER');
const smtpPass = env('SMTP_PASS');

if (isProduction) {
  const problems: string[] = [];
  if (sessionSecret.length < 32 || new Set(sessionSecret).size < 8) problems.push('SESSION_SECRET debe ser una clave aleatoria de al menos 32 caracteres.');
  if (!/^https:\/\/[^/\s]+\/?$/.test(appUrl)) problems.push('APP_URL debe ser la dirección pública de la tienda y empezar con https://');
  if (problems.length) {
    console.error(`\nConfiguración insegura para producción (archivo .env):\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
    process.exit(1);
  }
  if (!smtpUser || !smtpPass) console.warn('Aviso: sin SMTP_USER y SMTP_PASS no se envía ningún correo (tampoco los de recuperar contraseña).');
  if (!env('DATABASE_CA_CERT')) console.warn('Aviso: sin DATABASE_CA_CERT la conexión a la base va cifrada, pero no se verifica la identidad del servidor.');
}

const databaseUrl = env('DATABASE_URL');
if (!/^postgres(ql)?:\/\/.+/.test(databaseUrl)) {
  const hint = databaseUrl.startsWith('sb_')
    ? 'pegaste una clave de API de Supabase; ahí va la cadena de conexión a la base de datos.'
    : databaseUrl
      ? 'el valor no es una cadena de conexión de PostgreSQL.'
      : 'está vacía.';
  console.error(
    `\nDATABASE_URL en el archivo .env no es válida: ${hint}\n` +
      'Cópiala desde el Dashboard de Supabase: botón "Connect" → "Session pooler".\n' +
      'Debe verse así: postgresql://postgres.xxxx:TU-CONTRASEÑA@aws-...pooler.supabase.com:5432/postgres\n',
  );
  process.exit(1);
}
{
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    console.error('\nDATABASE_URL está mal formada. Si la contraseña tiene caracteres como @ : / # ? %, cámbiala por una sin ellos o codifícalos.\n');
    process.exit(1);
  }
  if (/[[\]]/.test(decodeURIComponent(parsed.password))) {
    console.error(
      '\nLa contraseña en DATABASE_URL tiene corchetes [ ]. En la cadena de Supabase, [YOUR-PASSWORD] se reemplaza completo,\n' +
        'corchetes incluidos: ...postgres.xxxx:MiClave123@aws-... (no ...:[MiClave123]@...).\n',
    );
    process.exit(1);
  }
  // La conexión directa de Supabase (db.<proyecto>.supabase.co) solo funciona por IPv6 en el plan gratuito.
  if (/^db\.[a-z0-9]+\.supabase\.co$/.test(parsed.hostname)) {
    console.warn(
      '\nAviso: DATABASE_URL usa la conexión directa (db.xxxx.supabase.co), que en el plan gratuito solo funciona por IPv6.\n' +
        'Si la conexión falla por tiempo de espera, usa la del "Session pooler" (Connect → Session pooler).\n',
    );
  }
}

export const config = {
  isProduction,
  port: Number(env('PORT', '3000')),
  /** Necesario detrás de un proxy (cPanel, Nginx) para detectar HTTPS y la IP real. */
  trustProxy: env('TRUST_PROXY', isProduction ? '1' : ''),
  // Sin clave (solo posible en desarrollo) se usa una aleatoria: las sesiones se cierran al reiniciar.
  sessionSecret: sessionSecret || crypto.randomBytes(32).toString('hex'),
  appUrl,
  /** Peticiones a la API por minuto y por IP. */
  rateLimitPerMinute: Number(env('RATE_LIMIT_PER_MINUTE', '300')) || 300,
  /**
   * No hay pasarela de pago: aceptar "tarjeta" marcaría pedidos como pagados sin cobrar.
   * Por eso solo existe como simulación en desarrollo, y ninguna variable la activa en producción.
   */
  paymentMethods: isProduction ? ['transferencia', 'efectivo'] : ['transferencia', 'tarjeta', 'efectivo'],
  publicDir: env('PUBLIC_DIR', path.join(ROOT_DIR, 'public')),
  db: {
    url: databaseUrl,
    poolMax: Number(env('DB_POOL_MAX', '10')),
    /** Certificado raíz de Supabase (Dashboard → Database Settings → SSL) para verificar el servidor. */
    caCertPath: env('DATABASE_CA_CERT'),
  },
  supabase: {
    url: env('SUPABASE_URL').replace(/\/+$/, ''),
    secretKey: env('SUPABASE_SECRET_KEY'),
    bucket: env('SUPABASE_BUCKET', 'productos'),
  },
  smtp: {
    host: env('SMTP_HOST', 'smtp.gmail.com'),
    port: Number(env('SMTP_PORT', '587')),
    user: smtpUser,
    pass: smtpPass,
    fromName: env('SMTP_FROM_NAME', 'Mundo Librería'),
  },
  /** Sin SMTP configurado, en desarrollo los correos se escriben en este archivo. */
  mailLogPath: env('MAIL_LOG_PATH', path.join(ROOT_DIR, 'logs', 'mail_debug.log')),
};
