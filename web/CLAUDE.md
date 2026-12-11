# Web (React + Vite + Tailwind + Recharts)

- Nunca llames a APIs externas desde `web/`: todo llega del servidor (`src/lib/api.ts`).
- Textos: el español es la clave. Envuélvelos en `t()` / `k()` / `tj()` y añade la traducción al final de `src/lib/locales/en.ts` (búscala con grep antes; no leas el archivo entero). `i18n.test.ts` falla si falta alguna.
- Colores de datos: paleta categórica `SERIES` en `src/lib/status.ts` (validada para fondo oscuro); tipo de mercado con `KIND_COLOR`. Los colores de estado (good/warn/serious/critical) no se usan para series.
- Hay 3 diseños (`src/layouts`: Corriente, Cristal, Sistema) y varios temas: un cambio de sección debe verse bien en los tres.
- Las preferencias del usuario viven en `localStorage` y se sincronizan con Supabase al iniciar sesión (manda la nube). Solo la clave publicable de Supabase en la web.
