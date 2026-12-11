# Notas para agentes

- Idioma de la interfaz, comentarios y mensajes: español.
- Monorepo npm workspaces (`server`, `web`); cada uno tiene su `CLAUDE.md` con sus reglas. `.npmrc` usa `legacy-peer-deps=true` (evita un fallo de npm con peers de vitest).
- `master` es producción: Railway despliega cada push. Trabaja siempre en una rama y con PR.
- Las claves solo viven en `.env` (nunca en el código, en logs ni en mensajes; `redactUrl` las oculta). No leas `.env`: usa `.env.example`.
- Datos simulados solo con `MOCK_APIS=true` / `--mock`, y la UI debe mostrar el aviso de modo demo.
- Arquitectura, endpoints y pasos para añadir una API: sección correspondiente de `README.md` (léela solo si la tarea lo necesita).

## Verificar sin gastar contexto

- Mientras trabajas: solo lo afectado, p. ej. `npm test -w server -- parsers`, `npm run typecheck -w web`.
- Antes de terminar un cambio: `npm run ci:quiet` (lo mismo que `npm run ci`, con salida mínima). Si falla, vuelve a correr solo el paso que falló.
- Archivos grandes: búscalos con grep y edita el fragmento; no los leas enteros (`web/src/lib/locales/en.ts`, `package-lock.json`).
