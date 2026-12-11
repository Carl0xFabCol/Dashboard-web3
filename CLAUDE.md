# Notas para agentes

- Idioma de la interfaz, comentarios y mensajes: español.
- Monorepo npm workspaces (`server`, `web`). `.npmrc` usa `legacy-peer-deps=true` (evita un fallo de npm con peers de vitest).
- Antes de terminar un cambio: `npm run ci`.
- Toda llamada externa pasa por `HttpClient.json(providerId, url)` para que cuente en el panel de estado. Nunca llames a APIs externas desde `web/`.
- Las claves solo viven en `.env` (nunca en el código ni en logs; `redactUrl` las oculta).
- Datos simulados solo con `MOCK_APIS=true` / `--mock`, y la UI debe mostrar el aviso de modo demo.
- Colores de datos: paleta categórica `SERIES` en `web/src/lib/status.ts` (validada para fondo oscuro). Los colores de estado (good/warn/serious/critical) no se usan para series.
