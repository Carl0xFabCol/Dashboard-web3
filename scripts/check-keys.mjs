// Muestra qué claves están configuradas en .env (sin imprimir su valor).
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const path = join(root, '.env');
if (!existsSync(path)) {
  console.error('✖ No existe .env. Ejecuta: npm run setup');
  process.exit(1);
}
const vars = Object.fromEntries(
  readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);
const keys = [
  ['COINGECKO_DEMO_API_KEY', 'recomendada', 'https://www.coingecko.com/en/developers/dashboard'],
  ['ETHERSCAN_API_KEY', 'opcional', 'https://etherscan.io/myapikey'],
  ['BLOCKSCOUT_API_KEY', 'opcional', 'https://dev.blockscout.com'],
  ['ETF_API_KEY', 'opcional', 'https://cryptoetf.today/en/console/keys?create=1'],
  ['VITE_SUPABASE_URL', 'cuentas', 'https://supabase.com/dashboard (Data API)'],
  ['VITE_SUPABASE_PUBLISHABLE_KEY', 'cuentas', 'https://supabase.com/dashboard (API Keys)'],
];
for (const [name, level, url] of keys) {
  const v = vars[name];
  const ok = Boolean(v);
  const masked = ok ? `${v.slice(0, 3)}…${v.slice(-2)}` : '';
  console.log(`${ok ? '✔' : '○'} ${name.padEnd(24)} ${ok ? masked : `(${level}) -> ${url}`}`);
}
