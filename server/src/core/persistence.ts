import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { DatasetScheduler } from './datasets.js';
import type { MetricsStore } from './metrics.js';

interface Snapshot {
  savedAt: number;
  usage: Record<string, { month: string; calls: number }>;
  datasets: Record<string, { data: unknown; updatedAt: number }>;
}

/** Guarda los últimos datos buenos y el consumo mensual para arrancar con datos y no perder la cuenta de la cuota. */
export class Persistence {
  constructor(private file: string) {}

  async load(scheduler: DatasetScheduler, metrics: MetricsStore) {
    try {
      const snap = JSON.parse(await readFile(this.file, 'utf8')) as Snapshot;
      for (const [id, u] of Object.entries(snap.usage ?? {}))
        metrics.restoreMonthCalls(id, u.month, u.calls);
      for (const [id, d] of Object.entries(snap.datasets ?? {}))
        scheduler.hydrate(id, d.data, d.updatedAt);
      return true;
    } catch {
      return false;
    }
  }

  async save(scheduler: DatasetScheduler, metrics: MetricsStore) {
    const snap: Snapshot = { savedAt: Date.now(), usage: metrics.usage(), datasets: {} };
    for (const s of scheduler.list()) {
      if (s.data && s.updatedAt) snap.datasets[s.id] = { data: s.data, updatedAt: s.updatedAt };
    }
    await mkdir(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify(snap));
    await rename(tmp, this.file);
  }
}
