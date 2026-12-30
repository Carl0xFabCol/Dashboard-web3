# Chainboard

[English](README.md)

Dashboard (español e inglés) en tiempo real de criptomercados con **APIs gratuitas**: volumen spot y de futuros por exchange (incluido Hyperliquid),
depósitos y retiradas de exchanges, volumen on-chain y DEX por blockchain, contratos desplegados por
blockchain, actividad de L2, sentimiento y comisiones. Un panel lateral muestra **siempre** el estado,
la latencia, la tasa de éxito y el consumo de cuota de cada API, y cada widget gestiona sus propios errores.

## Puesta en marcha (3 comandos)

Requisitos: **Node.js 20 o superior** (recomendado 22).

```bash
npm run setup        # crea .env desde .env.example e instala dependencias
npm run dev          # servidor (http://127.0.0.1:8787) + web (http://localhost:5173)
npm run check:apis   # prueba todas las APIs reales y muestra una tabla de estado
```

Sin red o para desarrollar la interfaz: `npm run dev:mock` usa datos **simulados** (lo indica un aviso en pantalla).

## Claves API

Todas son gratuitas. El dashboard funciona sin ninguna, pero con menos datos o más lento.

| Variable en `.env`       | Importancia | Qué activa                                                                                      | Dónde conseguirla                                                                                               |
| ------------------------ | ----------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `COINGECKO_DEMO_API_KEY` | Recomendada | Ranking de exchanges spot/derivados, precios, capitalización. Sin clave: ~5 req/min compartidas | Cuenta Demo en <https://www.coingecko.com/en/api/pricing> → <https://www.coingecko.com/en/developers/dashboard> |
| `ETHERSCAN_API_KEY`      | Opcional    | Gas de Ethereum                                                                                 | <https://etherscan.io/register> → <https://etherscan.io/myapikey>                                               |
| `BLOCKSCOUT_API_KEY`     | Opcional    | Contratos desplegados. Sin clave, Blockscout puede bloquear las consultas                       | <https://dev.blockscout.com>                                                                                    |

`npm run check:keys` te dice qué claves tienes configuradas sin mostrarlas.

## Fuentes de datos

| Dato                                                                    | API                                                                         | Clave         |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------- |
| Volumen spot/futuros, OI, funding                                       | Binance, Bybit, OKX, Hyperliquid (públicas)                                 | No            |
| Hyperliquid: mercados perps/spot, HYPE                                  | api.hyperliquid.xyz/info                                                    | No            |
| HyperEVM y Elysium: bloques, tx/s, gas, contratos desplegados (muestra) | RPC públicos (rpc.hyperliquid.xyz/evm, rpc.elysium.kinetiq.xyz) + DefiLlama | No            |
| Ranking de exchanges spot y derivados                                   | CoinGecko                                                                   | Demo (gratis) |
| Depósitos/retiradas de exchanges BTC/ETH                                | Coin Metrics Community                                                      | No            |
| Volumen transferido on-chain BTC/ETH                                    | Coin Metrics Community                                                      | No            |
| Volumen DEX y TVL por blockchain                                        | DefiLlama                                                                   | No            |
| Contratos desplegados por blockchain                                    | Blockscout (Ethereum, OP, Arbitrum, Gnosis, Scroll, zkSync)                 | Opcional      |
| Actividad de L2                                                         | growthepie                                                                  | No            |
| Fear & Greed                                                            | alternative.me                                                              | No            |
| Comisiones BTC / gas ETH                                                | mempool.space / Etherscan                                                   | No / Gratis   |

Base y Polygon no están en contratos: con la clave gratuita Blockscout exige plan de pago para esas cadenas y su explorador público bloquea las consultas automáticas. zkSync Era se consulta en su explorador público sin clave.

Descartadas por no tener plan gratuito con API (dic. 2026): Coinglass, CryptoQuant (flujos), Glassnode, Dune, Arkham.

## Temas

Cinco temas de color (Neón, Medianoche, Aurora, Synthwave y Claro) en el selector de la barra superior. Se guarda en el navegador. Los colores de las series usan paletas validadas para daltonismo en fondo oscuro y claro.

## Arquitectura

```
server/  Fastify + TypeScript
  core/http.ts         cliente HTTP: timeouts, reintentos con backoff, throttling por API, métricas
  core/metrics.ts      estado de cada API (latencia p50/p95, éxito, cuota mensual, errores)
  core/datasets.ts     planificador: refresco periódico, datos parciales, "últimos datos válidos"
  datasets/*.ts        un dataset por bloque del dashboard
  providers/registry.ts  catálogo de APIs, límites y claves
web/     React + Vite + Tailwind + Recharts
```

El navegador nunca llama a las APIs externas: el servidor cachea los datos, respeta los límites, oculta
las claves y envía el estado de las APIs en tiempo real por Server-Sent Events (`/api/stream`).

Endpoints: `GET /api/health`, `GET /api/datasets/:id`, `POST /api/datasets/:id/refresh`, `GET /api/events`.

## Automatización

- `npm run ci`: lint + formato + tipos + tests + build (lo mismo que GitHub Actions). `npm run ci:quiet` hace lo mismo con salida mínima.
- Hooks de git (husky): lint-staged al hacer commit, tipos y tests al hacer push.
- GitHub Actions: CI en cada push/PR y comprobación diaria de las APIs reales (`api-health.yml`). Las que bloquean los servidores de GitHub o no tienen clave salen como aviso, no como fallo.
- Dependabot: actualizaciones semanales de dependencias.
- Docker: `docker compose up -d --build` sirve todo en <http://localhost:8787>.

## Añadir una API nueva

1. Regístrala en `server/src/providers/registry.ts` (límites, clave).
2. Crea o amplía un dataset en `server/src/datasets/` usando `ctx.http.json('<id>', url)` y `ctx.collect` para fuentes parciales.
3. Añade su respuesta simulada en el archivo de su grupo en `server/src/mock/` y un test del parser.
4. Píntala con `DatasetCard` en `web/src/components/Sections.tsx`.

## Licencia

[MIT](LICENSE)
