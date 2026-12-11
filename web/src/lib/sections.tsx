import { t } from './i18n';
import type { ComponentType } from 'react';
import {
  ArrowLeftRight,
  Boxes,
  Coins,
  GitCompareArrows,
  Layers,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { HyperChainsCard, HyperliquidCard } from '../components/HyperSections';
import { CexDexCard, ExchangeRankingCard, VenuesCard } from '../components/ExchangeSections';
import { ChainActivityCard, EtfCard, ProtocolsCard } from '../components/DefiSections';
import {
  ChainsCard,
  ContractsCard,
  FlowsCard,
  L2Card,
  OnchainTransfersCard,
  SentimentCard,
} from '../components/Sections';
import type { Health } from './types';

type Card = ComponentType<{ health: Health | null; now: number }>;

/** Secciones de contenido compartidas por todos los diseños. El primer bloque es el principal. */
export const SECTIONS: {
  id: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  cards: Card[];
  datasets: string[];
}[] = [
  {
    id: 'exchanges',
    get title() {
      return t('Exchanges');
    },
    get desc() {
      return t(
        'Exchanges centralizados (CEX) y descentralizados (DEX) lado a lado: volumen spot y de perpetuos, interés abierto y funding. Incluye Hyperliquid en detalle.',
      );
    },
    icon: ArrowLeftRight,
    cards: [VenuesCard, CexDexCard, ExchangeRankingCard, HyperliquidCard, HyperChainsCard],
    datasets: ['venues', 'cex-aggregate', 'hyperliquid', 'hyper-chains'],
  },
  {
    id: 'flujos',
    get title() {
      return t('Flujos');
    },
    get desc() {
      return t('Depósitos y retiradas de exchanges, flujos de ETF, sentimiento y stablecoins.');
    },
    icon: Coins,
    cards: [FlowsCard, SentimentCard, EtfCard],
    datasets: ['network-flows', 'market', 'etf'],
  },
  {
    id: 'onchain',
    get title() {
      return t('On-chain');
    },
    get desc() {
      return t('Volumen DEX, TVL y actividad on-chain por blockchain.');
    },
    icon: Layers,
    cards: [ChainsCard, OnchainTransfersCard, ChainActivityCard],
    datasets: ['chains', 'network-flows'],
  },
  {
    id: 'protocolos',
    get title() {
      return t('Protocolos');
    },
    get desc() {
      return t('Ranking de los protocolos más usados con sus comisiones, ingresos, TVL y volumen.');
    },
    icon: Trophy,
    cards: [ProtocolsCard],
    datasets: ['protocols'],
  },
  {
    id: 'contratos',
    get title() {
      return t('Contratos');
    },
    get desc() {
      return t('Contratos desplegados y actividad de las L2 de Ethereum.');
    },
    icon: Boxes,
    cards: [ContractsCard, L2Card],
    datasets: ['contracts', 'l2'],
  },
];

/** Apartado de comparación temporal (un solo bloque a todo el ancho). */
export const COMPARE = {
  id: 'comparar',
  get title() {
    return t('Comparar');
  },
  get desc() {
    return t(
      'Series históricas una junto a otra: precio, funding, flujos, volumen, on-chain y comisiones.',
    );
  },
  icon: GitCompareArrows,
};
