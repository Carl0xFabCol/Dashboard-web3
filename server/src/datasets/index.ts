import type { DatasetDef } from '../core/datasets.js';
import { cexAggregateDataset, venuesDataset } from './exchanges.js';
import { hyperChainsDataset, hyperliquidDataset } from './hyperliquid.js';
import { historyDataset } from './history.js';
import { etfDataset, protocolsDataset } from './defi.js';
import { marketDataset } from './market.js';
import { chainsDataset, contractsDataset, l2Dataset, networkFlowsDataset } from './onchain.js';

export const DATASETS: DatasetDef<any>[] = [
  marketDataset,
  venuesDataset,
  cexAggregateDataset,
  networkFlowsDataset,
  chainsDataset,
  contractsDataset,
  l2Dataset,
  hyperliquidDataset,
  hyperChainsDataset,
  historyDataset,
  protocolsDataset,
  etfDataset,
];
