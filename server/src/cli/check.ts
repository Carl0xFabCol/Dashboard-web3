/**
 * npm run check:apis
 * Ejecuta una vez cada dataset contra las APIs reales y muestra una tabla con
 * el estado y la latencia de cada proveedor. Útil tras configurar las claves.
 * Termina con error si alguna API falla; las que no se pueden comprobar desde aquí solo avisan.
 */
import { loadConfig } from '../config.js';
import { buildApp } from '../app.js';
import { DATASETS } from '../datasets/index.js';
import { verdict } from './verdict.js';

const cfg = { ...loadConfig(), LOG_LEVEL: 'silent' as const };
const { scheduler, metrics } = buildApp({ cfg, datasets: DATASETS });

const only = process.argv[2];
const ids = scheduler
  .list()
  .map((d) => d.id)
  .filter((id) => !only || id === only);
console.log(`Comprobando ${ids.length} datasets contra las APIs reales...\n`);
await Promise.all(ids.map((id) => scheduler.run(id)));

const icon: Record<string, string> = { ok: '✔', partial: '◐', error: '✖', loading: '…' };
for (const d of scheduler.list().filter((x) => ids.includes(x.id))) {
  console.log(`${icon[d.status]} ${d.title}  (${d.durationMs} ms)`);
  if (d.error) console.log(`    ✖ ${d.error.provider}: ${d.error.kindLabel} - ${d.error.message}`);
  for (const e of d.sourceErrors)
    console.log(`    ◐ ${e.source} [${e.provider}]: ${e.kindLabel} - ${e.message}`);
}

console.log('\nProveedores:');
const rows = metrics.snapshot().map((p) => ({
  API: p.name,
  estado: p.status,
  llamadas: p.total,
  errores: p.errors,
  'p50 ms': p.latency.p50 ?? '-',
  clave:
    p.keyConfigured === null
      ? 'no necesita'
      : p.keyConfigured
        ? 'configurada'
        : `falta (${p.keyMode})`,
}));
console.table(rows);
const checked = scheduler.list().filter((d) => ids.includes(d.id));
const skipped = checked.filter((d) => verdict(d) === 'skipped');
const failed = checked.filter((d) => verdict(d) === 'failed');

if (skipped.length) {
  console.log('\nSin comprobar (falta la clave o la API bloquea esta conexión):');
  for (const d of skipped) {
    console.log(`  - ${d.title}`);
    // En GitHub Actions, además, sale como aviso en el resumen del job.
    if (process.env.GITHUB_ACTIONS) console.log(`::warning title=API sin comprobar::${d.title}`);
  }
}
if (failed.length) {
  console.log('\nFallan:');
  for (const d of failed) console.log(`  - ${d.title}`);
}
process.exit(failed.length ? 1 : 0);
