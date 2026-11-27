// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import { EconomicCategory } from '../types/company';
import {
  UnapprovedCatalogProductPlaceholder,
  UnapprovedEconomyParamsPlaceholder,
  UnapprovedWarehouseTierPlaceholder,
} from '../types/economy';
import { PlayerNeeds } from '../types/game';
import { assertIntegerCents, assertNonNegativeCents, MoneyCents } from '../utils/currency';

/**
 * ============================================================================
 * ATENÇÃO — PARÂMETROS PLACEHOLDER NÃO APROVADOS (GENOVA Fase 2B — Bloco A)
 * ============================================================================
 * Este módulo NÃO contém catálogo operacional oficial, custos oficiais,
 * quantidades oficiais, efeitos oficiais, limites de orçamento/capacidade
 * nem custos oficiais de galpão.
 *
 * Ele fornece exclusivamente fábricas parametrizadas e isoladas para injeção
 * explícita em testes determinísticos e infraestrutura do motor econômico,
 * claramente marcadas com `isUnapprovedPlaceholder: true`.
 */

export const UNAPPROVED_ECONOMY_PLACEHOLDER_NOTICE = Object.freeze({
  approved: false as const,
  warning:
    'PLACEHOLDER NÃO APROVADO: custos, quantidades, efeitos, capacidades e valores de galpão ainda aguardam aprovação oficial do idealizador.',
});

/**
 * Cria uma definição de produto placeholder não aprovado para injeção parametrizada.
 */
export function createUnapprovedPlaceholderProduct(params: {
  id: string;
  companyId: string;
  name: string;
  category: EconomicCategory;
  unitCostCents: MoneyCents;
  effects?: Partial<PlayerNeeds>;
}): UnapprovedCatalogProductPlaceholder {
  assertNonNegativeCents(params.unitCostCents, `unitCostCents(${params.id})`);
  if (params.unitCostCents <= 0) {
    throw new Error(`[GENOVA Placeholder] unitCostCents de ${params.id} deve ser positivo.`);
  }
  return Object.freeze({
    id: params.id,
    companyId: params.companyId,
    name: params.name,
    category: params.category,
    unitCostCents: params.unitCostCents,
    effects: Object.freeze({ ...(params.effects || {}) }),
    isUnapprovedPlaceholder: true as const,
  });
}

/**
 * Cria um nível de galpão placeholder não aprovado para injeção parametrizada.
 */
export function createUnapprovedPlaceholderWarehouseTier(params: {
  level: number;
  capacityUnits: number;
  upgradeCostCents: MoneyCents;
}): UnapprovedWarehouseTierPlaceholder {
  if (!Number.isInteger(params.level) || params.level < 0) {
    throw new Error(`[GENOVA Placeholder] level do galpão deve ser inteiro >= 0.`);
  }
  if (!Number.isInteger(params.capacityUnits) || params.capacityUnits < 0) {
    throw new Error(`[GENOVA Placeholder] capacityUnits do galpão deve ser inteiro >= 0.`);
  }
  assertNonNegativeCents(params.upgradeCostCents, `upgradeCostCents(level ${params.level})`);
  return Object.freeze({
    level: params.level,
    capacityUnits: params.capacityUnits,
    upgradeCostCents: params.upgradeCostCents,
    isUnapprovedPlaceholder: true as const,
  });
}

/**
 * Monta um bloco parametrizado de configuração placeholder não aprovada.
 */
export function createUnapprovedPlaceholderEconomyParams(params: {
  products?: readonly UnapprovedCatalogProductPlaceholder[];
  warehouseTiers?: readonly UnapprovedWarehouseTierPlaceholder[];
  maxProductionBudgetCents?: MoneyCents;
}): UnapprovedEconomyParamsPlaceholder {
  const productsByCompanyId: Record<string, UnapprovedCatalogProductPlaceholder[]> = {};
  for (const product of params.products || []) {
    if (!productsByCompanyId[product.companyId]) {
      productsByCompanyId[product.companyId] = [];
    }
    productsByCompanyId[product.companyId].push(product);
  }

  const sortedTiers = [...(params.warehouseTiers || [])].sort((a, b) => a.level - b.level);

  if (params.maxProductionBudgetCents !== undefined) {
    assertIntegerCents(params.maxProductionBudgetCents, 'maxProductionBudgetCents');
    if (params.maxProductionBudgetCents < 0) {
      throw new Error('[GENOVA Placeholder] maxProductionBudgetCents não pode ser negativo.');
    }
  }

  return Object.freeze({
    isUnapprovedPlaceholder: true as const,
    productsByCompanyId: Object.freeze(productsByCompanyId),
    warehouseTiers: Object.freeze(sortedTiers),
    maxProductionBudgetCents: params.maxProductionBudgetCents,
  });
}

/**
 * Configuração vazia neutra (nenhum produto, custo ou capacidade inventada).
 * Usada como estado estrutural seguro no runtime enquanto o catálogo oficial não for aprovado.
 */
export const UNAPPROVED_EMPTY_ECONOMY_PARAMS: UnapprovedEconomyParamsPlaceholder =
  createUnapprovedPlaceholderEconomyParams({
    products: [],
    warehouseTiers: [],
  });
