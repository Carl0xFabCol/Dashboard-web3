/**
 * fetch simulado para desarrollo sin red (MOCK_APIS=true).
 * Devuelve respuestas con la misma forma que las APIs reales, con valores
 * aleatorios verosímiles, latencia variable y algún fallo ocasional para
 * poder ver el panel de estado y el manejo de errores en acción.
 * NUNCA se usa si MOCK_APIS no está activado.
 */
import { rnd, json, FAIL_RATE } from './util.js';
import { mockCex } from './cex.js';
import { mockDefillama } from './defillama.js';
import { mockOnchain } from './onchain.js';
import { mockDex } from './dex.js';

/** Un archivo por grupo de proveedores: añade la respuesta simulada en el que corresponda. */
const HANDLERS = [mockCex, mockDefillama, mockOnchain, mockDex];

function respond(u: URL, body?: unknown): Response {
  for (const handle of HANDLERS) {
    const r = handle(u, body);
    if (r) return r;
  }
  return json({ error: 'mock: ruta no simulada' }, 404);
}

export const mockFetch: typeof fetch = async (input, init) => {
  const u = new URL(
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
  );
  await new Promise((r) => setTimeout(r, rnd(60, 700)));
  const failRate = FAIL_RATE[u.hostname] ?? 0.02;
  if (Math.random() < failRate) {
    return Math.random() < 0.5
      ? json({ error: 'Too Many Requests (simulado)' }, 429)
      : json({ error: 'Bad Gateway (simulado)' }, 502);
  }
  let body: unknown;
  try {
    body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
  } catch {
    body = undefined;
  }
  return respond(u, body);
};
