import { useDataset } from './api';
import type {
  ChainsData,
  ContractsRow,
  HyperliquidData,
  L2Row,
  MarketData,
  NetworkFlowsData,
  VenuesData,
} from './types';

export const sumOf = (xs: (number | null | undefined)[]) => {
  const v = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
};

/** Cifras clave calculadas a partir de los datasets; compartidas por todos los diseños. */
export function useSummary() {
  const market = useDataset<MarketData>('market').data?.data ?? null;
  const venues = useDataset<VenuesData>('venues').data?.data ?? null;
  const flows = useDataset<NetworkFlowsData>('network-flows').data?.data ?? null;
  const chains = useDataset<ChainsData>('chains').data?.data ?? null;
  const contracts = useDataset<{ chains: ContractsRow[] }>('contracts').data?.data ?? null;
  const hl = useDataset<HyperliquidData>('hyperliquid').data?.data ?? null;
  const l2 = useDataset<{ chains: L2Row[] }>('l2').data?.data ?? null;

  const btc = flows?.assets.find((a) => a.asset === 'btc');
  const eth = flows?.assets.find((a) => a.asset === 'eth');
  const lastWith = (s: typeof btc) =>
    s ? [...s.series].reverse().find((p) => p.netflowUsd !== null) : undefined;
  const btcNet = lastWith(btc);
  const ethNet = lastWith(eth);

  return {
    market,
    venues,
    flows,
    chains,
    contracts,
    hl,
    l2,
    marketCap: market?.global?.marketCapUsd ?? null,
    marketCapChange: market?.global?.marketCapChange24h ?? null,
    btcDominance: market?.global?.btcDominance ?? null,
    spotTotal: sumOf(venues?.venues.map((v) => v.spotVolumeUsd) ?? []),
    futuresTotal: sumOf(venues?.venues.map((v) => v.futuresVolumeUsd) ?? []),
    oiTotal: sumOf(venues?.venues.map((v) => v.openInterestUsd) ?? []),
    btcNet,
    ethNet,
    dexTotal: chains?.totalDexVolume24hUsd ?? null,
    contracts24h: sumOf(contracts?.chains.map((c) => c.newContracts24h) ?? []),
    contractChains: contracts?.chains.filter((c) => c.newContracts24h !== null).length ?? 0,
    fearGreed: market?.fearGreed ?? null,
    stablecoins: market?.stablecoins?.totalUsd ?? null,
    prices: market?.prices ?? [],
  };
}
