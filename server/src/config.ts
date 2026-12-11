import { z } from 'zod';

const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalKey = z.preprocess(emptyToUndefined, z.string().min(8).optional());

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  HOST: z.string().default('127.0.0.1'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  REFRESH_MULTIPLIER: z.coerce.number().min(0.25).max(20).default(1),
  COINGECKO_DEMO_API_KEY: optionalKey,
  ETHERSCAN_API_KEY: optionalKey,
  BLOCKSCOUT_API_KEY: optionalKey,
  // cryptoetf.today (flujos de ETF), clave gratuita.
  ETF_API_KEY: optionalKey,
  DASHBOARD_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(6).optional()),
  // Cuentas de usuario (Supabase). Ambas son públicas por diseño; la seguridad la dan las reglas RLS.
  VITE_SUPABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  VITE_SUPABASE_PUBLISHABLE_KEY: optionalKey,
  // Se entra con nombre de usuario; Supabase exige un email, así que se usa uno interno
  // (usuario@este-dominio) que nunca recibe correo. El email real será una función aparte.
  // Si no se indica, se usa <proyecto>.supabase.co (ver usernameDomain en app.ts).
  AUTH_USERNAME_DOMAIN: z.preprocess(emptyToUndefined, z.string().optional()),
  MOCK_APIS: z.preprocess((v) => v === 'true' || v === '1', z.boolean()).default(false),
  NODE_ENV: z.string().default('development'),
  // Railway la define sola en sus contenedores; sirve para detectar que estamos allí.
  RAILWAY_ENVIRONMENT: z.preprocess(emptyToUndefined, z.string().optional()),
});

export type Config = z.infer<typeof schema> & { hostForced?: string };

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Configuración inválida en .env:\n${issues}`);
  }
  return withPlatformHost(parsed.data);
}

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);

/**
 * En Railway (o en Docker con NODE_ENV=production) el proxy público solo llega al
 * contenedor si el servidor escucha en todas las interfaces. Si se pegó el .env local
 * (HOST=127.0.0.1) en las variables, la app arranca "bien" pero Railway responde
 * "Application failed to respond". Aquí se corrige y se avisa en el log.
 */
function withPlatformHost(cfg: Config): Config {
  const remote = Boolean(cfg.RAILWAY_ENVIRONMENT);
  if (remote && LOOPBACK.has(cfg.HOST)) return { ...cfg, HOST: '0.0.0.0', hostForced: cfg.HOST };
  return cfg;
}

export const config = loadConfig({
  ...process.env,
  MOCK_APIS: process.argv.includes('--mock') ? 'true' : process.env.MOCK_APIS,
});
