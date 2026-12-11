# Servidor (Fastify + TypeScript)

- Toda llamada externa pasa por `HttpClient.json(providerId, url)` (`ctx.http.json` en los datasets) para que cuente en el panel de estado. Nunca uses `fetch` directo.
- Cada API está registrada en `src/providers/registry.ts` (límites, clave). Un dataset por bloque del dashboard en `src/datasets/`; usa `ctx.collect` para fuentes parciales.
- Respuestas simuladas en `src/mock/`, un archivo por grupo (`cex`, `defillama`, `onchain`, `dex`); utilidades en `mock/util.ts`. Toda API nueva necesita su mock y un test del parser en `test/`.
- Las APIs reales no son alcanzables desde el contenedor cloud: prueba con `--mock` y con tests.
