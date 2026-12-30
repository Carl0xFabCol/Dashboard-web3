# Chainboard

[Español](README.es.md)

A real-time crypto market dashboard, in Spanish and English, built on **free APIs**: spot and futures volume by exchange (Hyperliquid included),
exchange deposits and withdrawals, on-chain and DEX volume by blockchain, contracts deployed by blockchain, L2 activity, sentiment and fees.
A side panel **always** shows the status, latency, success rate and quota use of each API, and each widget handles its own errors.

## Getting started (3 commands)

Requirements: **Node.js 20 or later** (22 recommended).

```bash
npm run setup        # creates .env from .env.example and installs dependencies
npm run dev          # server (http://127.0.0.1:8787) + web (http://localhost:5173)
npm run check:apis   # tests every real API and prints a status table
```

With no network, or to work on the interface, `npm run dev:mock` uses **simulated** data (a notice on screen says so).

## API keys

All of them are free. The dashboard works without any, but with less data or more slowly.

| Variable in `.env`       | Importance  | What it enables                                                                              | Where to get it                                                                                                  |
| ------------------------ | ----------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `COINGECKO_DEMO_API_KEY` | Recommended | Spot/derivatives exchange ranking, prices, market cap. Without a key: ~5 shared requests/min | Demo account at <https://www.coingecko.com/en/api/pricing> → <https://www.coingecko.com/en/developers/dashboard> |
| `ETHERSCAN_API_KEY`      | Optional    | Ethereum gas                                                                                 | <https://etherscan.io/register> → <https://etherscan.io/myapikey>                                                |
| `BLOCKSCOUT_API_KEY`     | Optional    | Deployed contracts. Without a key, Blockscout may block the requests                         | <https://dev.blockscout.com>                                                                                     |
| `ETF_API_KEY`            | Optional    | Spot ETF flows                                                                               | <https://cryptoetf.today/en/console/keys?create=1>                                                               |

`npm run check:keys` tells you which keys are set without showing them.

## Data sources

| Data                                                                 | API                                                                        | Key         |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------- |
| Spot/futures volume, open interest, funding                          | Binance, Bybit, OKX, Hyperliquid (public)                                  | No          |
| Hyperliquid: perp/spot markets, HYPE                                 | api.hyperliquid.xyz/info                                                   | No          |
| HyperEVM and Elysium: blocks, tx/s, gas, deployed contracts (sample) | Public RPCs (rpc.hyperliquid.xyz/evm, rpc.elysium.kinetiq.xyz) + DefiLlama | No          |
| Spot and derivatives exchange ranking                                | CoinGecko                                                                  | Demo (free) |
| BTC/ETH exchange deposits and withdrawals                            | Coin Metrics Community                                                     | No          |
| BTC/ETH on-chain transfer volume                                     | Coin Metrics Community                                                     | No          |
| DEX volume and TVL by blockchain                                     | DefiLlama                                                                  | No          |
| Contracts deployed by blockchain                                     | Blockscout (Ethereum, OP, Arbitrum, Gnosis, Scroll, zkSync)                | Optional    |
| L2 activity                                                          | growthepie                                                                 | No          |
| Spot ETF flows                                                       | cryptoetf.today                                                            | Free        |
| Fear & Greed                                                         | alternative.me                                                             | No          |
| BTC fees / ETH gas                                                   | mempool.space / Etherscan                                                  | No / Free   |

Contracts leave out Base and Polygon: with a free key, Blockscout asks for a paid plan on those chains, and its public explorer blocks automated requests. zkSync Era is read from its public explorer, without a key.

Ruled out for having no free plan with an API (Dec 2026): Coinglass, CryptoQuant (flows), Glassnode, Dune, Arkham.

## Themes

Five color themes (Neon, Midnight, Aurora, Synthwave and Light) in the selector of the top bar. The choice is saved in the browser. Series colors use palettes checked for color blindness on dark and light backgrounds.

## Architecture

```
server/  Fastify + TypeScript
  core/http.ts         HTTP client: timeouts, retries with backoff, throttling per API, metrics
  core/metrics.ts      status of each API (p50/p95 latency, success, monthly quota, errors)
  core/datasets.ts     scheduler: periodic refresh, partial data, "last valid data"
  datasets/*.ts        one dataset per dashboard block
  providers/registry.ts  catalog of APIs, limits and keys
web/     React + Vite + Tailwind + Recharts
```

The browser never calls the external APIs: the server caches the data, respects the limits, hides
the keys and sends the status of the APIs in real time over Server-Sent Events (`/api/stream`).

Endpoints: `GET /api/health`, `GET /api/datasets/:id`, `POST /api/datasets/:id/refresh`, `GET /api/events`.

## Automation

- `npm run ci`: lint + format + types + tests + build (the same as GitHub Actions). `npm run ci:quiet` does the same with minimal output.
- Git hooks (husky): lint-staged on commit, types and tests on push.
- GitHub Actions: CI on every pull request and push to `master`, and a daily check of the real APIs (`api-health.yml`). APIs that block GitHub's servers, or whose key is missing, show up as a warning instead of a failure.
- Dependabot: weekly dependency updates.
- Docker: `docker compose up -d --build` serves everything at <http://localhost:8787>.

## Adding a new API

1. Register it in `server/src/providers/registry.ts` (limits, key).
2. Create or extend a dataset in `server/src/datasets/`, using `ctx.http.json('<id>', url)`, and `ctx.collect` for partial sources.
3. Add its simulated response to the file of its group in `server/src/mock/`, and a test of the parser.
4. Draw it with `DatasetCard` in `web/src/components/Sections.tsx`.

## License

[MIT](LICENSE)
