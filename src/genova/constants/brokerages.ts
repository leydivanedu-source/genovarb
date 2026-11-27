import { DistrictId } from '../types/game';
import { CompanyDefinition } from '../types/company';
import {
  assertNonNegativeCents,
  BANK_BUYBACK_RETAINED_PERCENT,
  percentageFloorCents,
} from '../utils/currency';

/**
 * GENOVA v1.2.3 — Sistema de Corretoras, Revenda e Recompra pelo Mercado
 * Três casas oficiais de corretagem no circuito principal (Casas #7, #17 e #27).
 * Não ocupam vértices institucionais (#0, #10, #20, #30) nem a transição #39 -> #0.
 */
export const BROKERAGE_TILE_IDS = ['7', '17', '27'] as const;
export type BrokerageTileId = (typeof BROKERAGE_TILE_IDS)[number];

export const BROKERAGE_TILES_SET = new Set<string>(BROKERAGE_TILE_IDS);

export interface BrokerageDefinition {
  tileId: BrokerageTileId;
  name: string;
  shortName: string;
  districtId: DistrictId;
  districtName: string;
  description: string;
  accentColor: string;
  specialty: string;
}

export const BROKERAGES: BrokerageDefinition[] = [
  {
    tileId: '7',
    name: 'Corretora Dia a Dia',
    shortName: 'CORRETORA DIA A DIA',
    districtId: 'dia_a_dia',
    districtName: 'Dia a dia',
    description: 'Mesa de negociações e liquidação de negócios e conveniências essenciais da cidade.',
    accentColor: '#0ea5e9', // sky-500
    specialty: 'Serviços Essenciais & Mobilidade',
  },
  {
    tileId: '17',
    name: 'Corretora Comercial Genova',
    shortName: 'CORRETORA COMERCIAL',
    districtId: 'servicos_comercio',
    districtName: 'Serviços e comércio',
    description: 'Bolsa de intermediação: transferência de pontos de comércio, alimentação e serviços.',
    accentColor: '#f59e0b', // amber-500
    specialty: 'Comércio Varejista & Gastronomia',
  },
  {
    tileId: '27',
    name: 'Corretora de Lazer & Entretenimento',
    shortName: 'CORRETORA LAZER',
    districtId: 'lazer',
    districtName: 'Lazer',
    description: 'Balcão de ativos do setor de entretenimento, bem-estar e cultura da cidade.',
    accentColor: '#8b5cf6', // purple-500
    specialty: 'Entretenimento & Bem-Estar',
  },
];

export const BROKERAGES_MAP = new Map<string, BrokerageDefinition>(
  BROKERAGES.map((b) => [b.tileId, b])
);

/**
 * Verifica se a casa indicada é uma das três corretoras oficiais
 */
export function isBrokerageTile(tileId: string): boolean {
  return BROKERAGE_TILES_SET.has(tileId);
}

/**
 * Retorna as informações detalhadas da corretora sediada na casa
 */
export function getBrokerageForTile(tileId: string): BrokerageDefinition | null {
  return BROKERAGES_MAP.get(tileId) || null;
}

/**
 * REGRA ECONÔMICA OBRIGATÓRIA DA GENOVA v1.2.3 + Fase 2B:
 * Recompra pelo Mercado / Banco com deságio fixo de 20% (retém 80%).
 *
 * Fórmula (em centavos inteiros):
 * Valor de recompra dos ativos = (preço-base + galpão + estoque ao custo) × 80 / 100
 *
 * Exemplos (apenas preço-base, sem galpão/estoque):
 * - Empresa econômica (§150,00 = 15000): recebe §120,00 (12000).
 * - Empresa intermediária (§600,00 = 60000): recebe §480,00 (48000).
 * - Empresa premium (§1.000,00 = 100000): recebe §800,00 (80000).
 */
export function calculateMarketBuybackPrice(
  company: CompanyDefinition,
  upgradesInvestedCents: number = 0,
  stockValueAtCostCents: number = 0
): number {
  const baseCents = assertNonNegativeCents(company.basePrice, 'company.basePrice');
  const upgradesCents = assertNonNegativeCents(upgradesInvestedCents, 'upgradesInvestedCents');
  const stockCents = assertNonNegativeCents(stockValueAtCostCents, 'stockValueAtCostCents');
  const eligibleInvestment = baseCents + upgradesCents + stockCents;
  return percentageFloorCents(eligibleInvestment, BANK_BUYBACK_RETAINED_PERCENT);
}
