import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { config } from './config.js';
import { buildApp } from './app.js';
import { Persistence } from './core/persistence.js';
import { DATASETS } from './datasets/index.js';
import { mockFetch } from './mock/fetch.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { app, scheduler, metrics } = buildApp({
  cfg: config,
  datasets: DATASETS,
  fetchImpl: config.MOCK_APIS ? mockFetch : undefined,
  staticDir: join(root, 'web', 'dist'),
});

const persistence = new Persistence(
  join(root, '.data', config.MOCK_APIS ? 'state.mock.json' : 'state.json'),
);
if (config.MOCK_APIS) app.log.warn('MODO DEMO: MOCK_APIS=true, los datos son SIMULADOS.');
await persistence.load(scheduler, metrics);

const missing = [
  !config.COINGECKO_DEMO_API_KEY && 'COINGECKO_DEMO_API_KEY (recomendada)',
  !config.ETHERSCAN_API_KEY && 'ETHERSCAN_API_KEY (opcional)',
  !config.BLOCKSCOUT_API_KEY && 'BLOCKSCOUT_API_KEY (opcional)',
].filter(Boolean);
if (missing.length) app.log.warn(`Claves sin configurar: ${missing.join(', ')}. Ver .env.example`);

if (config.hostForced)
  app.log.warn(
    `HOST=${config.hostForced} no es accesible desde fuera en Railway: se usa 0.0.0.0. Borra la variable HOST en Railway.`,
  );
await app.listen({ port: config.PORT, host: config.HOST });
if (config.RAILWAY_ENVIRONMENT)
  app.log.info(
    `Railway: escuchando en el puerto ${config.PORT}. El dominio público (Settings → Networking) debe apuntar a ese puerto.`,
  );
scheduler.start();
const saver = setInterval(() => void persistence.save(scheduler, metrics).catch(() => {}), 60_000);

const shutdown = async () => {
  clearInterval(saver);
  scheduler.stop();
  await persistence.save(scheduler, metrics).catch(() => {});
  await app.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
