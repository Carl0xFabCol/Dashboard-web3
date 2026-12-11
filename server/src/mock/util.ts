/** Utilidades compartidas por las respuestas simuladas. */
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const days = (n: number) =>
  Array.from({ length: n }, (_, i) => Date.now() - (n - 1 - i) * 86_400_000);
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Paseo aleatorio determinista por día, para que los históricos tengan forma creíble. */
export function walk(n: number, start: number, vol: number, seed = 1) {
  let x = start;
  let r = seed;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647 - 0.5;
  return Array.from({ length: n }, () => (x = Math.max(start * 0.2, x * (1 + rand() * vol))));
}
export const dayStart = (t: number) => Math.floor(t / 86_400_000) * 86_400_000;

export const MOCK_PROTOCOLS: [string, string, number][] = [
  ['Tether', 'Stablecoin Issuer', 2.1e7],
  ['Circle', 'Stablecoin Issuer', 7e6],
  ['Uniswap', 'Dexs', 3.2e6],
  ['Hyperliquid', 'Derivatives', 3e6],
  ['PancakeSwap', 'Dexs', 1.9e6],
  ['Aave', 'Lending', 2.4e6],
  ['Lido', 'Liquid Staking', 2.8e6],
  ['Pump', 'Launchpad', 1.5e6],
  ['Jupiter', 'Dexs', 1.2e6],
  ['Raydium', 'Dexs', 9e5],
  ['Ethena', 'Basis Trading', 1.1e6],
  ['Sky', 'CDP', 8e5],
];

export const FAIL_RATE: Record<string, number> = {
  'mempool.space': 0.25,
  'zksync.blockscout.com': 1,
  'api.growthepie.com': 0.1,
};
