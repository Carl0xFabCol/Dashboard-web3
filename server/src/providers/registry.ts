import type { Config } from '../config.js';

export type KeyMode = 'none' | 'optional' | 'recommended' | 'required';

export interface ProviderDef {
  id: string;
  name: string;
  category: 'exchange' | 'aggregator' | 'onchain' | 'sentiment';
  homepage: string;
  docs: string;
  keyEnv?: keyof Config;
  keyMode: KeyMode;
  signupUrl?: string;
  /** Límite documentado, legible por humanos. */
  limits: string;
  /** Separación mínima entre peticiones al mismo proveedor (ms). */
  minGapMs: number;
  /** Cuota mensual conocida (para mostrar el consumo). */
  monthlyQuota?: number;
}

export const PROVIDERS: ProviderDef[] = [
  {
    id: 'coingecko',
    name: 'CoinGecko',
    category: 'aggregator',
    homepage: 'https://www.coingecko.com',
    docs: 'https://docs.coingecko.com/reference/introduction',
    keyEnv: 'COINGECKO_DEMO_API_KEY',
    keyMode: 'recommended',
    signupUrl: 'https://www.coingecko.com/en/developers/dashboard',
    limits: 'Demo: 100 req/min y 10.000 req/mes. Sin clave: ~5 req/min (compartido por IP).',
    minGapMs: 1500,
    monthlyQuota: 10_000,
  },
  {
    id: 'binance',
    name: 'Binance',
    category: 'exchange',
    homepage: 'https://www.binance.com',
    docs: 'https://developers.binance.com/docs/binance-spot-api-docs/rest-api',
    keyMode: 'none',
    limits: 'Público por IP: 6.000 de peso/min (spot), 2.400/min (futuros).',
    minGapMs: 250,
  },
  {
    id: 'bybit',
    name: 'Bybit',
    category: 'exchange',
    homepage: 'https://www.bybit.com',
    docs: 'https://bybit-exchange.github.io/docs/v5/market/tickers',
    keyMode: 'none',
    limits: 'Público por IP: ~600 req/5 s.',
    minGapMs: 250,
  },
  {
    id: 'okx',
    name: 'OKX',
    category: 'exchange',
    homepage: 'https://www.okx.com',
    docs: 'https://www.okx.com/docs-v5/en/#public-data-rest-api',
    keyMode: 'none',
    limits: 'Público por IP: 20 req/2 s por endpoint.',
    minGapMs: 250,
  },
  {
    id: 'hyperliquid',
    name: 'Hyperliquid',
    category: 'exchange',
    homepage: 'https://app.hyperliquid.xyz',
    docs: 'https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint',
    keyMode: 'none',
    limits: 'Público por IP: 1.200 de peso/min (las consultas info pesan 2-20).',
    minGapMs: 300,
  },
  {
    id: 'dydx',
    name: 'dYdX',
    category: 'exchange',
    homepage: 'https://dydx.trade',
    docs: 'https://docs.dydx.xyz/indexer-client/http',
    keyMode: 'none',
    limits: 'Indexer público indexer.dydx.trade: límite por IP no publicado.',
    minGapMs: 500,
  },
  {
    id: 'aster',
    name: 'Aster',
    category: 'exchange',
    homepage: 'https://www.asterdex.com',
    docs: 'https://asterdex.github.io/aster-api-website/futures/general-info',
    keyMode: 'none',
    limits: 'Público por IP: 2.400 de peso/min (futuros).',
    minGapMs: 250,
  },
  {
    id: 'lighter',
    name: 'Lighter',
    category: 'exchange',
    homepage: 'https://lighter.xyz',
    docs: 'https://apidocs.lighter.xyz',
    keyMode: 'none',
    limits: 'API pública mainnet.zklighter.elliot.ai: límite por IP no publicado.',
    minGapMs: 500,
  },
  {
    id: 'variational',
    name: 'Variational',
    category: 'exchange',
    homepage: 'https://omni.variational.io',
    docs: 'https://docs.variational.io/for-developers/api',
    keyMode: 'none',
    limits: 'API de lectura pública: 10 req / 10 s por IP.',
    minGapMs: 1100,
  },
  {
    id: 'hyperevm',
    name: 'HyperEVM RPC',
    category: 'onchain',
    homepage: 'https://hyperliquid.gitbook.io/hyperliquid-docs/hyperevm',
    docs: 'https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm',
    keyMode: 'none',
    limits: 'RPC público rpc.hyperliquid.xyz/evm: 100 req/min por IP.',
    minGapMs: 700,
  },
  {
    id: 'elysium',
    name: 'Elysium RPC',
    category: 'onchain',
    homepage: 'https://elysium.kinetiq.xyz',
    docs: 'https://elysium.kinetiq.xyz',
    keyMode: 'none',
    limits: 'RPC público rpc.elysium.kinetiq.xyz, límite no publicado.',
    minGapMs: 700,
  },
  {
    id: 'coinmetrics',
    name: 'Coin Metrics',
    category: 'onchain',
    homepage: 'https://coinmetrics.io/community-network-data/',
    docs: 'https://docs.coinmetrics.io/api/v4/',
    keyMode: 'none',
    limits: 'Community: 10 req / 6 s por IP.',
    minGapMs: 800,
  },
  {
    id: 'defillama',
    name: 'DefiLlama',
    category: 'onchain',
    homepage: 'https://defillama.com',
    docs: 'https://api-docs.defillama.com/',
    keyMode: 'none',
    limits: 'API libre sin clave, límite "estándar" no publicado.',
    minGapMs: 400,
  },
  {
    id: 'blockscout',
    name: 'Blockscout',
    category: 'onchain',
    homepage: 'https://www.blockscout.com',
    docs: 'https://docs.blockscout.com/devs/apis',
    keyEnv: 'BLOCKSCOUT_API_KEY',
    keyMode: 'optional',
    signupUrl: 'https://dev.blockscout.com',
    limits: 'Sin clave: 300 req/min por IP y explorador. Con clave: 5-10 req/s.',
    minGapMs: 250,
  },
  {
    id: 'growthepie',
    name: 'growthepie',
    category: 'onchain',
    homepage: 'https://www.growthepie.com',
    docs: 'https://docs.growthepie.com/api-reference',
    keyMode: 'none',
    limits: 'Sin clave: máx. 10 req/min, con User-Agent identificable.',
    minGapMs: 6500,
  },
  {
    id: 'etherscan',
    name: 'Etherscan',
    category: 'onchain',
    homepage: 'https://etherscan.io',
    docs: 'https://docs.etherscan.io/',
    keyEnv: 'ETHERSCAN_API_KEY',
    keyMode: 'required',
    signupUrl: 'https://etherscan.io/myapikey',
    limits: 'Gratis: 3 req/s y 100.000 req/día.',
    minGapMs: 400,
  },
  {
    id: 'cryptoetf',
    name: 'cryptoetf.today',
    category: 'aggregator',
    homepage: 'https://cryptoetf.today',
    docs: 'https://cryptoetf.today/en/api',
    keyEnv: 'ETF_API_KEY',
    keyMode: 'required',
    signupUrl: 'https://cryptoetf.today/en/console/keys?create=1',
    limits: 'Gratis: 60 req/min, últimos 30 días, uso no comercial y con enlace a la fuente.',
    minGapMs: 1100,
  },
  {
    id: 'solana',
    name: 'Solana RPC',
    category: 'onchain',
    homepage: 'https://solana.com',
    docs: 'https://solana.com/docs/rpc/http/getrecentperformancesamples',
    keyMode: 'none',
    limits: 'RPC público api.mainnet-beta.solana.com: 100 req/10 s por IP.',
    minGapMs: 500,
  },
  {
    id: 'alternative',
    name: 'Alternative.me',
    category: 'sentiment',
    homepage: 'https://alternative.me/crypto/fear-and-greed-index/',
    docs: 'https://alternative.me/crypto/fear-and-greed-index/#api',
    keyMode: 'none',
    limits: '60 req/min.',
    minGapMs: 1000,
  },
  {
    id: 'mempool',
    name: 'mempool.space',
    category: 'onchain',
    homepage: 'https://mempool.space',
    docs: 'https://mempool.space/docs/api/rest',
    keyMode: 'none',
    limits: 'Público, límite por IP no publicado.',
    minGapMs: 500,
  },
];

export const providerById = new Map(PROVIDERS.map((p) => [p.id, p]));

export function keyFor(cfg: Config, providerId: string): string | undefined {
  const p = providerById.get(providerId);
  if (!p?.keyEnv) return undefined;
  const v = cfg[p.keyEnv];
  return typeof v === 'string' && v ? v : undefined;
}
