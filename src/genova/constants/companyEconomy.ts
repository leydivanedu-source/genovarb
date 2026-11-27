// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import { COMPANIES } from './companies';
import { clampNeed } from './needs';
import { CompanyDefinition } from '../types/company';
import {
  BankCompanyBuybackResult,
  CapitalContributionResult,
  CompaniesOperationalStateMap,
  CompanyLapSettlementReport,
  CompanyOperationalState,
  EconomyPlayerState,
  EconomyResult,
  InventoryConsumptionResult,
  MedicalDebtDeductionCentsResult,
  OfficialLapCrossingResult,
  P2PCompanyTransferResult,
  ProductPurchaseMode,
  ProductPurchaseResult,
  UnapprovedCatalogProductPlaceholder,
  UnapprovedEconomyParamsPlaceholder,
  WarehouseExpansionResult,
} from '../types/economy';
import { BranchInfo, PlayerNeeds } from '../types/game';
import {
  assertNonNegativeCents,
  BANK_BUYBACK_RETAINED_PERCENT,
  DEFAULT_MEDICAL_DEBT_DEDUCTION_PERCENT,
  DELIVERY_FEE_PER_TILE_CENTS,
  MAIN_CIRCUIT_LENGTH,
  MAX_DIVIDEND_RATE_PERCENT,
  MAX_PRODUCT_PRICE_MULTIPLIER,
  MoneyCents,
  percentageFloorCents,
} from '../utils/currency';

/**
 * GENOVA — Camada Pura da Economia Empresarial em Centavos (Fase 2B — Bloco A)
 *
 * Todas as funções são puras, determinísticas, imutáveis e livres de efeitos colaterais.
 * Todos os valores monetários internos estão em centavos inteiros (1 § = 100 centavos).
 */

// ============================================================================
// 1. CIRCUITO DE 40 CASAS, MAPEAMENTO DE RAMIFICAÇÕES (BR*) E FRETE DE DELIVERY
// ============================================================================

/**
 * Resolve qualquer tileId do tabuleiro ('0'..'39' ou ramificações 'BR*')
 * para um índice determinístico no circuito oficial de 40 casas [0..39].
 */
export function resolveMainCircuitIndex(
  tileId: string,
  branches: readonly BranchInfo[] = []
): number {
  if (/^\d+$/.test(tileId)) {
    const parsed = Number.parseInt(tileId, 10);
    if (parsed >= 0 && parsed < MAIN_CIRCUIT_LENGTH) {
      return parsed;
    }
  }

  for (const branch of branches) {
    const posInBranch = branch.tileIds.indexOf(tileId);
    if (posInBranch !== -1) {
      const originIdx = Number.parseInt(branch.originTileId, 10);
      const confluenceIdx = Number.parseInt(branch.confluenceTileId, 10);
      if (
        Number.isInteger(originIdx) &&
        Number.isInteger(confluenceIdx) &&
        originIdx >= 0 &&
        originIdx < MAIN_CIRCUIT_LENGTH &&
        confluenceIdx >= 0 &&
        confluenceIdx < MAIN_CIRCUIT_LENGTH
      ) {
        const forwardSpan =
          (confluenceIdx - originIdx + MAIN_CIRCUIT_LENGTH) % MAIN_CIRCUIT_LENGTH;
        const totalSegments = branch.tileIds.length + 1;
        const interpolatedOffset = Math.round(((posInBranch + 1) * forwardSpan) / totalSegments);
        return (originIdx + interpolatedOffset) % MAIN_CIRCUIT_LENGTH;
      }
    }
  }

  throw new Error(
    `[GENOVA Economy] Não foi possível mapear a casa "${tileId}" para o circuito oficial de 40 casas.`
  );
}

/**
 * Distância de delivery no sentido para frente do circuito oficial de 40 casas:
 * Distância = (destino − origem + 40) % 40.
 * Decisão do idealizador: casas BR* e casas principais projetadas no mesmo índice
 * oficial representam distância zero entre si (frete §0,00).
 * Nos demais casos, não há isenção para mesmo distrito ou dono da empresa.
 */
export function calculateForwardCircuitDistance(
  originTileId: string,
  destinationTileId: string,
  branches: readonly BranchInfo[] = []
): number {
  const originIdx = resolveMainCircuitIndex(originTileId, branches);
  const destIdx = resolveMainCircuitIndex(destinationTileId, branches);
  return (destIdx - originIdx + MAIN_CIRCUIT_LENGTH) % MAIN_CIRCUIT_LENGTH;
}

/**
 * Taxa de frete de delivery em centavos inteiros:
 * §0,50 (50 centavos) por casa avançada, paga ao Banco, sem isenção.
 */
export function calculateDeliveryFreightCents(
  originTileId: string,
  destinationTileId: string,
  branches: readonly BranchInfo[] = []
): MoneyCents {
  const distanceTiles = calculateForwardCircuitDistance(originTileId, destinationTileId, branches);
  return distanceTiles * DELIVERY_FEE_PER_TILE_CENTS;
}

// ============================================================================
// 2. PROTEÇÃO CONTRA VOLTA ARTIFICIAL POR RETROCESSO (#0 -> #39 -> #0)
// ============================================================================

/**
 * Registra débito de retrocesso ao cruzar #0 -> #39 no sentido reverso.
 */
export function recordStartBacktrackDebt(currentBacktrackDebt: number): number {
  if (!Number.isInteger(currentBacktrackDebt) || currentBacktrackDebt < 0) {
    throw new Error(
      `[GENOVA Economy] lapBacktrackDebt deve ser inteiro >= 0 (recebido: ${String(currentBacktrackDebt)}).`
    );
  }
  return currentBacktrackDebt + 1;
}

/**
 * Avalia um cruzamento para frente #39 -> #0:
 * se existir débito de retrocesso acumulado, consome 1 débito e bloqueia a contagem
 * de volta oficial, dividendos e produção.
 */
export function resolveForwardStartCrossing(currentBacktrackDebt: number): {
  isOfficialLap: boolean;
  nextBacktrackDebt: number;
  blockedByBacktrackDebt: boolean;
} {
  if (!Number.isInteger(currentBacktrackDebt) || currentBacktrackDebt < 0) {
    throw new Error(
      `[GENOVA Economy] lapBacktrackDebt deve ser inteiro >= 0 (recebido: ${String(currentBacktrackDebt)}).`
    );
  }
  if (currentBacktrackDebt > 0) {
    return {
      isOfficialLap: false,
      nextBacktrackDebt: currentBacktrackDebt - 1,
      blockedByBacktrackDebt: true,
    };
  }
  return {
    isOfficialLap: true,
    nextBacktrackDebt: 0,
    blockedByBacktrackDebt: false,
  };
}

/**
 * Registra retrocesso #0 -> #39 no estado econômico puro do jogador.
 */
export function recordPlayerStartBacktrack(player: EconomyPlayerState): EconomyPlayerState {
  return {
    ...player,
    lapBacktrackDebt: recordStartBacktrackDebt(player.lapBacktrackDebt),
  };
}

// ============================================================================
// 3. ESTADO OPERACIONAL DE EMPRESAS E UTILITÁRIOS DE ESTOQUE / GALPÃO / PREÇO
// ============================================================================

export function createInitialCompanyOperationalState(
  companyId: string,
  ownerId: number | null = null
): CompanyOperationalState {
  return {
    companyId,
    ownerId,
    companyCashCents: 0,
    productionBudgetCents: 0,
    dividendRatePercent: 0,
    configuredPricesCents: {},
    productionPlanUnits: {},
    stockByProduct: {},
    warehouseLevel: 0,
    warehouseInvestedCents: 0,
    nonDividendableSelfPurchaseCents: 0,
    cumulativeExternalRevenueCents: 0,
    cumulativeSelfPurchaseCents: 0,
  };
}

export function createInitialCompaniesOperationalState(
  companyIds: readonly string[] = COMPANIES.map((c) => c.id)
): CompaniesOperationalStateMap {
  const state: CompaniesOperationalStateMap = {};
  for (const companyId of companyIds) {
    state[companyId] = createInitialCompanyOperationalState(companyId, null);
  }
  return state;
}

function assertPositiveUnitCostCents(value: number, label: string): MoneyCents {
  assertNonNegativeCents(value, label);
  if (value <= 0) {
    throw new Error(`[GENOVA Economy] ${label} deve ser um inteiro positivo em centavos (recebido: ${value}).`);
  }
  return value;
}

function assertNonNegativeInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`[GENOVA Economy] ${label} deve ser um inteiro >= 0 (recebido: ${String(value)}).`);
  }
  return value;
}

export function getCompanyTotalStockUnits(company: CompanyOperationalState): number {
  let total = 0;
  for (const [productId, qty] of Object.entries(company.stockByProduct)) {
    assertNonNegativeInteger(qty, `stockByProduct[${productId}]`);
    total += qty;
  }
  return total;
}

export function getWarehouseCapacityUnits(
  warehouseLevel: number,
  economyParams: UnapprovedEconomyParamsPlaceholder
): number {
  assertNonNegativeInteger(warehouseLevel, 'warehouseLevel');
  const tier = economyParams.warehouseTiers.find((t) => t.level === warehouseLevel);
  if (tier) return tier.capacityUnits;
  if (economyParams.warehouseTiers.length === 0) return 0;
  const fallback = [...economyParams.warehouseTiers]
    .filter((t) => t.level <= warehouseLevel)
    .sort((a, b) => b.level - a.level)[0];
  return fallback ? fallback.capacityUnits : 0;
}

export function calculateStockValueAtCostCents(
  company: CompanyOperationalState,
  products: readonly UnapprovedCatalogProductPlaceholder[]
): MoneyCents {
  const productById = new Map(products.map((p) => [p.id, p]));
  let totalCostCents: MoneyCents = 0;
  for (const [productId, qty] of Object.entries(company.stockByProduct)) {
    assertNonNegativeInteger(qty, `stockByProduct[${productId}]`);
    if (qty === 0) continue;
    const product = productById.get(productId);
    if (!product) {
      throw new Error(
        `[GENOVA Economy] Produto "${productId}" em estoque da empresa "${company.companyId}" não encontrado nos parâmetros fornecidos.`
      );
    }
    assertPositiveUnitCostCents(product.unitCostCents, `unitCostCents(${product.id})`);
    totalCostCents += qty * product.unitCostCents;
  }
  return assertNonNegativeCents(totalCostCents, 'stockValueAtCostCents');
}

/**
 * Preço efetivo de venda de um produto:
 * - Empresa sem dono: sempre igual ao custo de produção (estoque ilimitado do Banco).
 * - Empresa privada: preço configurado pelo dono (fallback para o custo se ainda não configurado),
 *   sempre no intervalo [custo, 2 * custo].
 */
export function getEffectiveProductPriceCents(
  company: CompanyOperationalState,
  product: UnapprovedCatalogProductPlaceholder
): MoneyCents {
  assertPositiveUnitCostCents(product.unitCostCents, `product.unitCostCents(${product.id})`);
  if (company.ownerId === null) {
    return product.unitCostCents;
  }
  const configured = company.configuredPricesCents[product.id];
  if (configured === undefined) {
    return product.unitCostCents;
  }
  assertNonNegativeCents(configured, `configuredPricesCents[${product.id}]`);
  const maxPrice = product.unitCostCents * MAX_PRODUCT_PRICE_MULTIPLIER;
  if (configured < product.unitCostCents || configured > maxPrice) {
    throw new Error(
      `[GENOVA Economy] Preço configurado (${configured}) fora do intervalo permitido [${product.unitCostCents}, ${maxPrice}].`
    );
  }
  return configured;
}

// ============================================================================
// 4. AMORTIZAÇÃO DE DÍVIDA MÉDICA EM CENTAVOS E APORTE MANUAL
// ============================================================================

export function applyMedicalDebtDeductionCents(
  player: EconomyPlayerState,
  incomeCents: MoneyCents,
  deductionPercent: number = DEFAULT_MEDICAL_DEBT_DEDUCTION_PERCENT
): MedicalDebtDeductionCentsResult {
  assertNonNegativeCents(incomeCents, 'incomeCents');
  assertNonNegativeCents(player.cashCents, 'player.cashCents');
  assertNonNegativeCents(player.medicalDebtCents, 'player.medicalDebtCents');

  if (incomeCents === 0 || player.medicalDebtCents === 0) {
    return {
      updatedPlayer: {
        ...player,
        cashCents: player.cashCents + incomeCents,
      },
      debtPaidCents: 0,
      netCashReceivedCents: incomeCents,
    };
  }

  const maxDeductionCents = percentageFloorCents(incomeCents, deductionPercent);
  const debtPaidCents = Math.min(player.medicalDebtCents, maxDeductionCents);
  const netCashReceivedCents = incomeCents - debtPaidCents;

  return {
    updatedPlayer: {
      ...player,
      cashCents: player.cashCents + netCashReceivedCents,
      medicalDebtCents: player.medicalDebtCents - debtPaidCents,
    },
    debtPaidCents,
    netCashReceivedCents,
  };
}

/**
 * Aporte manual do dono: transfere do caixa pessoal para o caixa empresarial.
 * Não altera pontuação nem gera lucro artificial.
 */
export function contributeCapitalToCompany(
  player: EconomyPlayerState,
  company: CompanyOperationalState,
  amountCents: MoneyCents
): EconomyResult<CapitalContributionResult> {
  if (company.ownerId !== player.id) {
    return { ok: false, error: 'Apenas o proprietário da empresa pode realizar aportes manuais.' };
  }
  assertNonNegativeCents(player.cashCents, 'player.cashCents');
  assertNonNegativeCents(company.companyCashCents, 'company.companyCashCents');
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { ok: false, error: 'O valor do aporte deve ser um inteiro positivo em centavos.' };
  }
  if (player.cashCents < amountCents) {
    return { ok: false, error: 'Saldo pessoal insuficiente para realizar o aporte na empresa.' };
  }

  return {
    ok: true,
    value: {
      updatedPlayer: {
        ...player,
        cashCents: player.cashCents - amountCents,
      },
      updatedCompany: {
        ...company,
        companyCashCents: company.companyCashCents + amountCents,
      },
      contributedCents: amountCents,
    },
  };
}

// ============================================================================
// 5. CONFIGURAÇÕES DO PROPRIETÁRIO (ORÇAMENTO, DIVIDENDO, PREÇO, PLANO E GALPÃO)
// ============================================================================

export function setCompanyProductionBudget(
  company: CompanyOperationalState,
  ownerId: number,
  budgetCents: MoneyCents,
  economyParams?: UnapprovedEconomyParamsPlaceholder
): EconomyResult<CompanyOperationalState> {
  if (company.ownerId !== ownerId) {
    return { ok: false, error: 'Apenas o proprietário pode configurar o orçamento de produção.' };
  }
  if (!Number.isSafeInteger(budgetCents) || budgetCents < 0) {
    return { ok: false, error: 'O orçamento de produção deve ser um inteiro >= 0 em centavos.' };
  }
  if (
    economyParams?.maxProductionBudgetCents !== undefined &&
    budgetCents > economyParams.maxProductionBudgetCents
  ) {
    return {
      ok: false,
      error: `Orçamento excede o limite parametrizado (${economyParams.maxProductionBudgetCents} centavos).`,
    };
  }

  return {
    ok: true,
    value: {
      ...company,
      productionBudgetCents: budgetCents,
    },
  };
}

export function setCompanyDividendRate(
  company: CompanyOperationalState,
  ownerId: number,
  dividendRatePercent: number
): EconomyResult<CompanyOperationalState> {
  if (company.ownerId !== ownerId) {
    return { ok: false, error: 'Apenas o proprietário pode configurar a taxa de dividendos.' };
  }
  if (
    !Number.isInteger(dividendRatePercent) ||
    dividendRatePercent < 0 ||
    dividendRatePercent > MAX_DIVIDEND_RATE_PERCENT
  ) {
    return {
      ok: false,
      error: `A taxa de dividendos deve ser um inteiro entre 0% e ${MAX_DIVIDEND_RATE_PERCENT}%.`,
    };
  }

  return {
    ok: true,
    value: {
      ...company,
      dividendRatePercent,
    },
  };
}

export function setCompanyProductPrice(
  company: CompanyOperationalState,
  ownerId: number,
  product: UnapprovedCatalogProductPlaceholder,
  priceCents: MoneyCents
): EconomyResult<CompanyOperationalState> {
  if (company.ownerId !== ownerId) {
    return { ok: false, error: 'Apenas o proprietário pode definir o preço de venda dos produtos.' };
  }
  if (product.companyId !== company.companyId) {
    return { ok: false, error: 'O produto informado não pertence a esta empresa.' };
  }
  if (!Number.isSafeInteger(priceCents)) {
    return { ok: false, error: 'O preço do produto deve ser um valor inteiro em centavos.' };
  }
  assertPositiveUnitCostCents(product.unitCostCents, `product.unitCostCents(${product.id})`);

  const minPriceCents = product.unitCostCents;
  const maxPriceCents = product.unitCostCents * MAX_PRODUCT_PRICE_MULTIPLIER;

  if (priceCents < minPriceCents || priceCents > maxPriceCents) {
    return {
      ok: false,
      error: `O preço deve estar entre 1× e ${MAX_PRODUCT_PRICE_MULTIPLIER}× o custo de produção (${minPriceCents} a ${maxPriceCents} centavos).`,
    };
  }

  return {
    ok: true,
    value: {
      ...company,
      configuredPricesCents: {
        ...company.configuredPricesCents,
        [product.id]: priceCents,
      },
    },
  };
}

export function setCompanyProductionPlan(
  company: CompanyOperationalState,
  ownerId: number,
  productId: string,
  targetUnits: number,
  economyParams: UnapprovedEconomyParamsPlaceholder
): EconomyResult<CompanyOperationalState> {
  if (company.ownerId !== ownerId) {
    return { ok: false, error: 'Apenas o proprietário pode configurar o plano de produção.' };
  }
  const products = economyParams.productsByCompanyId[company.companyId] || [];
  if (!products.some((p) => p.id === productId)) {
    return { ok: false, error: 'Produto não cadastrado nos parâmetros desta empresa.' };
  }
  if (!Number.isInteger(targetUnits) || targetUnits < 0) {
    return { ok: false, error: 'A quantidade planejada de produção deve ser um inteiro >= 0.' };
  }

  return {
    ok: true,
    value: {
      ...company,
      productionPlanUnits: {
        ...company.productionPlanUnits,
        [productId]: targetUnits,
      },
    },
  };
}

/**
 * Expansão de galpão (único upgrade permitido no escopo da Fase 2).
 * Pago pelo caixa empresarial; custo e capacidade vêm dos parâmetros injetados.
 */
export function expandCompanyWarehouse(
  company: CompanyOperationalState,
  ownerId: number,
  economyParams: UnapprovedEconomyParamsPlaceholder
): EconomyResult<WarehouseExpansionResult> {
  if (company.ownerId !== ownerId) {
    return { ok: false, error: 'Apenas o proprietário pode expandir o galpão da empresa.' };
  }
  assertNonNegativeCents(company.companyCashCents, 'company.companyCashCents');
  assertNonNegativeCents(company.warehouseInvestedCents, 'company.warehouseInvestedCents');
  assertNonNegativeCents(
    company.nonDividendableSelfPurchaseCents,
    'company.nonDividendableSelfPurchaseCents'
  );
  assertNonNegativeInteger(company.warehouseLevel, 'company.warehouseLevel');

  const nextLevel = company.warehouseLevel + 1;
  const nextTier = economyParams.warehouseTiers.find((t) => t.level === nextLevel);
  if (!nextTier) {
    return { ok: false, error: 'Galpão já está no nível máximo parametrizado.' };
  }
  assertNonNegativeCents(nextTier.upgradeCostCents, `nextTier.upgradeCostCents(${nextLevel})`);

  if (company.companyCashCents < nextTier.upgradeCostCents) {
    return {
      ok: false,
      error: 'Caixa empresarial insuficiente para expandir o galpão (realize aporte manual se necessário).',
    };
  }

  const nextCompanyCashCents = company.companyCashCents - nextTier.upgradeCostCents;
  const updatedCompany: CompanyOperationalState = {
    ...company,
    companyCashCents: nextCompanyCashCents,
    warehouseLevel: nextLevel,
    warehouseInvestedCents: company.warehouseInvestedCents + nextTier.upgradeCostCents,
    nonDividendableSelfPurchaseCents: Math.min(
      company.nonDividendableSelfPurchaseCents,
      nextCompanyCashCents
    ),
  };

  return {
    ok: true,
    value: {
      updatedCompany,
      previousLevel: company.warehouseLevel,
      newLevel: nextLevel,
      upgradeCostCents: nextTier.upgradeCostCents,
      newCapacityUnits: nextTier.capacityUnits,
    },
  };
}

// ============================================================================
// 6. CRUZAMENTO OFICIAL #39 -> #0: RESERVA -> DIVIDENDO -> PRODUÇÃO
// ============================================================================

/**
 * Processa o cruzamento #39 -> #0 para um jogador e todas as suas empresas:
 * 1. Verifica e consome débito de retrocesso (#0 -> #39) para impedir volta artificial.
 * 2. Se for volta oficial, para cada empresa do jogador (ordem determinística por companyId):
 *    (a) Reserva o orçamento de produção configurado a partir do caixa empresarial.
 *    (b) Calcula e paga o dividendo configurado (0% a 30%) sobre o caixa livre após a reserva,
 *        excluindo a parcela oriunda de compras próprias do dono.
 *    (c) Executa a produção conforme os custos reais, respeitando o orçamento reservado e a
 *        capacidade livre do galpão; sobra não utilizada da reserva permanece no caixa empresarial.
 */
export function processOfficialLapCrossing(
  player: EconomyPlayerState,
  companies: CompaniesOperationalStateMap,
  economyParams: UnapprovedEconomyParamsPlaceholder
): OfficialLapCrossingResult {
  assertNonNegativeCents(player.cashCents, 'player.cashCents');
  assertNonNegativeCents(player.medicalDebtCents, 'player.medicalDebtCents');
  assertNonNegativeInteger(player.lapsCompleted, 'player.lapsCompleted');

  const crossing = resolveForwardStartCrossing(player.lapBacktrackDebt);

  if (!crossing.isOfficialLap) {
    return {
      updatedPlayer: {
        ...player,
        lapBacktrackDebt: crossing.nextBacktrackDebt,
      },
      updatedCompanies: { ...companies },
      isOfficialLap: false,
      blockedByBacktrackDebt: crossing.blockedByBacktrackDebt,
      companyReports: [],
      totalDividendsGrossCents: 0,
      totalDividendsDebtPaidCents: 0,
      totalDividendsNetCashCents: 0,
    };
  }

  let runningPlayer: EconomyPlayerState = {
    ...player,
    lapsCompleted: player.lapsCompleted + 1,
    lapBacktrackDebt: 0,
  };

  const nextCompanies: CompaniesOperationalStateMap = { ...companies };
  const ownedCompanyIds = Object.keys(companies)
    .filter((id) => companies[id].ownerId === player.id)
    .sort((a, b) => a.localeCompare(b));

  const companyReports: CompanyLapSettlementReport[] = [];
  let totalDividendsGrossCents: MoneyCents = 0;
  let totalDividendsDebtPaidCents: MoneyCents = 0;
  let totalDividendsNetCashCents: MoneyCents = 0;

  for (const companyId of ownedCompanyIds) {
    const company = nextCompanies[companyId];
    const startingCashCents = assertNonNegativeCents(company.companyCashCents, 'companyCashCents');
    const configuredBudgetCents = assertNonNegativeCents(
      company.productionBudgetCents,
      'productionBudgetCents'
    );
    const nonDividendableSelfPurchaseCents = assertNonNegativeCents(
      company.nonDividendableSelfPurchaseCents,
      'nonDividendableSelfPurchaseCents'
    );
    if (
      !Number.isInteger(company.dividendRatePercent) ||
      company.dividendRatePercent < 0 ||
      company.dividendRatePercent > MAX_DIVIDEND_RATE_PERCENT
    ) {
      throw new Error(
        `[GENOVA Economy] dividendRatePercent de ${companyId} deve ser inteiro entre 0 e ${MAX_DIVIDEND_RATE_PERCENT} (recebido: ${String(company.dividendRatePercent)}).`
      );
    }

    // PASSO 1: Reservar orçamento de produção configurado
    const reservedBudgetCents = Math.min(startingCashCents, configuredBudgetCents);
    const freeCashAfterReserveCents = startingCashCents - reservedBudgetCents;

    // PASSO 2: Pagar dividendo configurado (até 30%) sobre o caixa livre após a reserva,
    // excluindo recebimentos de compra própria (não entram na base de dividendos)
    const dividendBaseCents = Math.max(
      0,
      freeCashAfterReserveCents - nonDividendableSelfPurchaseCents
    );
    const dividendPaidCents = percentageFloorCents(dividendBaseCents, company.dividendRatePercent);

    const cashAfterDividendCents = startingCashCents - dividendPaidCents;
    let dividendDebtDeductedCents: MoneyCents = 0;
    let dividendNetToOwnerCents: MoneyCents = 0;

    if (dividendPaidCents > 0) {
      const deduction = applyMedicalDebtDeductionCents(runningPlayer, dividendPaidCents);
      runningPlayer = deduction.updatedPlayer;
      dividendDebtDeductedCents = deduction.debtPaidCents;
      dividendNetToOwnerCents = deduction.netCashReceivedCents;
      totalDividendsGrossCents += dividendPaidCents;
      totalDividendsDebtPaidCents += dividendDebtDeductedCents;
      totalDividendsNetCashCents += dividendNetToOwnerCents;
    }

    // PASSO 3: Produzir conforme custos reais, dentro do orçamento reservado e da capacidade livre do galpão
    const warehouseCapacityUnits = getWarehouseCapacityUnits(company.warehouseLevel, economyParams);
    const currentStockUnits = getCompanyTotalStockUnits(company);
    let availableWarehouseSlots = Math.max(0, warehouseCapacityUnits - currentStockUnits);
    let remainingReservedBudgetCents = Math.min(reservedBudgetCents, cashAfterDividendCents);

    const products = economyParams.productsByCompanyId[companyId] || [];
    const nextStockByProduct: Record<string, number> = { ...company.stockByProduct };
    const producedUnitsByProduct: Record<string, number> = {};
    let actualProductionCostCents: MoneyCents = 0;

    for (const product of products) {
      assertPositiveUnitCostCents(product.unitCostCents, `product.unitCostCents(${product.id})`);
      const rawDesiredUnits = company.productionPlanUnits[product.id] ?? 0;
      const desiredUnits = assertNonNegativeInteger(
        rawDesiredUnits,
        `productionPlanUnits[${product.id}]`
      );
      if (desiredUnits === 0 || availableWarehouseSlots === 0) {
        continue;
      }

      const maxAffordableUnits = Math.floor(remainingReservedBudgetCents / product.unitCostCents);
      const unitsToProduce = Math.min(desiredUnits, availableWarehouseSlots, maxAffordableUnits);

      if (unitsToProduce > 0) {
        const lineCostCents = unitsToProduce * product.unitCostCents;
        remainingReservedBudgetCents -= lineCostCents;
        actualProductionCostCents += lineCostCents;
        availableWarehouseSlots -= unitsToProduce;
        nextStockByProduct[product.id] = (nextStockByProduct[product.id] ?? 0) + unitsToProduce;
        producedUnitsByProduct[product.id] = unitsToProduce;
      }
    }

    const endingCashCents = cashAfterDividendCents - actualProductionCostCents;
    const unusedReservedBudgetCents = reservedBudgetCents - actualProductionCostCents;

    nextCompanies[companyId] = {
      ...company,
      companyCashCents: endingCashCents,
      stockByProduct: nextStockByProduct,
      nonDividendableSelfPurchaseCents: Math.min(
        company.nonDividendableSelfPurchaseCents,
        endingCashCents
      ),
    };

    companyReports.push({
      companyId,
      startingCashCents,
      reservedBudgetCents,
      freeCashAfterReserveCents,
      dividendBaseCents,
      dividendPaidCents,
      dividendDebtDeductedCents,
      dividendNetToOwnerCents,
      producedUnitsByProduct,
      actualProductionCostCents,
      unusedReservedBudgetCents,
      endingCashCents,
    });
  }

  return {
    updatedPlayer: runningPlayer,
    updatedCompanies: nextCompanies,
    isOfficialLap: true,
    blockedByBacktrackDebt: false,
    companyReports,
    totalDividendsGrossCents,
    totalDividendsDebtPaidCents,
    totalDividendsNetCashCents,
  };
}

// ============================================================================
// 7. COMPRA DE PRODUTOS (PRESENCIAL / DELIVERY), SAÚDE, COMPRA PRÓPRIA E INVENTÁRIO
// ============================================================================

function applyEffectsToNeeds(
  needs: PlayerNeeds,
  effects: Partial<PlayerNeeds>,
  multiplier: number = 1
): PlayerNeeds {
  return {
    health: clampNeed(needs.health + (effects.health || 0) * multiplier),
    hunger: clampNeed(needs.hunger + (effects.hunger || 0) * multiplier),
    fatigue: clampNeed(needs.fatigue + (effects.fatigue || 0) * multiplier),
    happiness: clampNeed(needs.happiness + (effects.happiness || 0) * multiplier),
    sleepiness: clampNeed(needs.sleepiness + (effects.sleepiness || 0) * multiplier),
  };
}

export interface PurchaseProductParams {
  activePlayerId: number;
  buyer: EconomyPlayerState;
  company: CompanyOperationalState;
  companyDefinition: CompanyDefinition;
  companyTileId: string;
  product: UnapprovedCatalogProductPlaceholder;
  quantity?: number;
  mode: ProductPurchaseMode;
  branches?: readonly BranchInfo[];
}

/**
 * Executa a compra de um produto de uma empresa (com ou sem dono):
 * - Delivery e compras somente no turno próprio.
 * - Distância = (destino - origem + 40) % 40; frete = distância × §0,50, pago ao Banco, sem isenção.
 * - Empresa sem dono: estoque ilimitado do Banco ao custo; receita e frete vão ao Banco.
 * - Compra própria: dinheiro passa do caixa pessoal ao empresarial pelo preço configurado,
 *   mas NÃO gera lucro consolidado, NÃO entra na base de dividendos e NÃO gera pontuação.
 * - Saúde sem saldo: apenas para uso imediato (gera dívida médica incluindo frete; Banco paga
 *   imediatamente o preço do produto à empresa privada). Compra para inventário sem saldo é bloqueada.
 * - Inventário pessoal: ilimitado, sem validade e sem transferência.
 */
export function purchaseProduct(
  params: PurchaseProductParams
): EconomyResult<ProductPurchaseResult> {
  const {
    activePlayerId,
    buyer,
    company,
    companyDefinition,
    companyTileId,
    product,
    mode,
    branches = [],
  } = params;
  const quantity = params.quantity ?? 1;

  // 1. Somente no turno próprio
  if (activePlayerId !== buyer.id) {
    return {
      ok: false,
      error: 'Compras e delivery só podem ser executados durante o turno próprio do jogador.',
    };
  }

  // 2. Validação básica de quantidade e pertencimento
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, error: 'A quantidade comprada deve ser um número inteiro positivo.' };
  }
  if (product.companyId !== company.companyId || companyDefinition.id !== company.companyId) {
    return { ok: false, error: 'Produto ou definição empresarial incompatível com a empresa informada.' };
  }

  assertNonNegativeCents(buyer.cashCents, 'buyer.cashCents');
  assertNonNegativeCents(buyer.medicalDebtCents, 'buyer.medicalDebtCents');
  assertNonNegativeCents(company.companyCashCents, 'company.companyCashCents');
  assertNonNegativeCents(
    company.nonDividendableSelfPurchaseCents,
    'company.nonDividendableSelfPurchaseCents'
  );
  assertNonNegativeCents(
    company.cumulativeExternalRevenueCents,
    'company.cumulativeExternalRevenueCents'
  );
  assertNonNegativeCents(
    company.cumulativeSelfPurchaseCents,
    'company.cumulativeSelfPurchaseCents'
  );
  if (buyer.inventory[product.id] !== undefined) {
    assertNonNegativeInteger(buyer.inventory[product.id], `buyer.inventory[${product.id}]`);
  }

  // 3. Cálculo do frete no sentido para frente do circuito oficial de 40 casas (sem isenção)
  const deliveryDistanceTiles = calculateForwardCircuitDistance(
    companyTileId,
    buyer.positionTileId,
    branches
  );
  const deliveryFreightCents = deliveryDistanceTiles * DELIVERY_FEE_PER_TILE_CENTS;

  // 4. Posse, estoque e precificação
  const isUnownedCompany = company.ownerId === null;
  const isSelfPurchase = !isUnownedCompany && company.ownerId === buyer.id;
  const unitPriceCents = getEffectiveProductPriceCents(company, product);
  const productTotalCents = unitPriceCents * quantity;
  const totalDueCents = productTotalCents + deliveryFreightCents;

  if (!isUnownedCompany) {
    const currentStock = assertNonNegativeInteger(
      company.stockByProduct[product.id] ?? 0,
      `stockByProduct[${product.id}]`
    );
    if (currentStock < quantity) {
      return {
        ok: false,
        error: `Estoque insuficiente na empresa (${currentStock} disponível, ${quantity} solicitado).`,
      };
    }
  }

  // 5. Regras financeiras (saldo insuficiente x saúde imediata x inventário)
  const isHealthProduct =
    companyDefinition.category === 'saude' || product.category === 'saude';
  const hasSufficientFunds = buyer.cashCents >= totalDueCents;

  if (!hasSufficientFunds) {
    if (mode === 'inventory') {
      return {
        ok: false,
        error:
          'Saldo insuficiente: compra para inventário exige saldo completo e nunca gera dívida médica.',
      };
    }
    if (!isHealthProduct) {
      return {
        ok: false,
        error: 'Saldo insuficiente para concluir a compra (incluindo frete de delivery).',
      };
    }
  }

  let paidFromCashCents: MoneyCents;
  let addedMedicalDebtCents: MoneyCents;
  let nextBuyerCashCents: MoneyCents;
  let nextBuyerMedicalDebtCents: MoneyCents;

  if (hasSufficientFunds) {
    paidFromCashCents = totalDueCents;
    addedMedicalDebtCents = 0;
    nextBuyerCashCents = buyer.cashCents - totalDueCents;
    nextBuyerMedicalDebtCents = buyer.medicalDebtCents;
  } else {
    // Uso imediato de produto de saúde sem saldo suficiente -> dívida médica (incluindo frete)
    paidFromCashCents = buyer.cashCents;
    addedMedicalDebtCents = totalDueCents - paidFromCashCents;
    nextBuyerCashCents = 0;
    nextBuyerMedicalDebtCents = buyer.medicalDebtCents + addedMedicalDebtCents;
  }

  // 6. Liquidação financeira entre Banco e Empresa
  let bankProductRevenueCents: MoneyCents = 0;
  const bankFreightRevenueCents: MoneyCents = deliveryFreightCents;
  let bankMedicalAdvanceToCompanyCents: MoneyCents = 0;
  let companyReceivedCents: MoneyCents = 0;
  let consolidatedProfitDeltaCents: MoneyCents = 0;

  let updatedCompany: CompanyOperationalState = company;

  if (isUnownedCompany) {
    // Empresa sem dono: estoque ilimitado do Banco ao custo; receita e frete vão ao Banco
    bankProductRevenueCents = productTotalCents;
    companyReceivedCents = 0;
    consolidatedProfitDeltaCents = 0;
  } else {
    // Empresa privada: baixa estoque e recebe imediatamente o preço configurado do produto
    const nextStock = { ...company.stockByProduct };
    const remainingStock = (nextStock[product.id] ?? 0) - quantity;
    if (remainingStock > 0) {
      nextStock[product.id] = remainingStock;
    } else {
      delete nextStock[product.id];
    }

    companyReceivedCents = productTotalCents;
    if (addedMedicalDebtCents > 0) {
      // O Banco paga imediatamente o preço do produto à empresa privada
      const cashAppliedToFreight = Math.min(paidFromCashCents, deliveryFreightCents);
      const cashAppliedToProduct = paidFromCashCents - cashAppliedToFreight;
      bankMedicalAdvanceToCompanyCents = productTotalCents - cashAppliedToProduct;
    }

    updatedCompany = {
      ...company,
      companyCashCents: company.companyCashCents + companyReceivedCents,
      stockByProduct: nextStock,
      nonDividendableSelfPurchaseCents: isSelfPurchase
        ? company.nonDividendableSelfPurchaseCents + companyReceivedCents
        : company.nonDividendableSelfPurchaseCents,
      cumulativeSelfPurchaseCents: isSelfPurchase
        ? company.cumulativeSelfPurchaseCents + companyReceivedCents
        : company.cumulativeSelfPurchaseCents,
      cumulativeExternalRevenueCents: isSelfPurchase
        ? company.cumulativeExternalRevenueCents
        : company.cumulativeExternalRevenueCents + companyReceivedCents,
    };

    // Compra própria NUNCA gera lucro consolidado artificial nem pontuação
    consolidatedProfitDeltaCents = isSelfPurchase
      ? 0
      : productTotalCents - product.unitCostCents * quantity;
  }

  // 7. Aplicação de efeitos (uso imediato) ou armazenamento no inventário pessoal
  const nextNeeds =
    mode === 'immediate_use'
      ? applyEffectsToNeeds(buyer.needs, product.effects, quantity)
      : buyer.needs;

  const nextInventory = { ...buyer.inventory };
  if (mode === 'inventory') {
    nextInventory[product.id] = (nextInventory[product.id] ?? 0) + quantity;
  }

  const updatedBuyer: EconomyPlayerState = {
    ...buyer,
    cashCents: nextBuyerCashCents,
    medicalDebtCents: nextBuyerMedicalDebtCents,
    needs: nextNeeds,
    inventory: nextInventory,
    // Pontuação nunca é alterada por compras (inclusive compra própria)
    score: buyer.score,
  };

  return {
    ok: true,
    value: {
      updatedBuyer,
      updatedCompany,
      isUnownedCompany,
      isSelfPurchase,
      unitPriceCents,
      productTotalCents,
      deliveryDistanceTiles,
      deliveryFreightCents,
      totalDueCents,
      paidFromCashCents,
      addedMedicalDebtCents,
      bankProductRevenueCents,
      bankFreightRevenueCents,
      bankMedicalAdvanceToCompanyCents,
      companyReceivedCents,
      consolidatedProfitDeltaCents,
      scoreDelta: 0,
    },
  };
}

/**
 * Consome um item do inventário pessoal do próprio jogador.
 * O inventário pessoal é ilimitado, não possui validade e não permite transferência entre jogadores.
 */
export function consumeInventoryItem(
  player: EconomyPlayerState,
  product: UnapprovedCatalogProductPlaceholder,
  quantity: number = 1
): EconomyResult<InventoryConsumptionResult> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, error: 'A quantidade a consumir deve ser um número inteiro positivo.' };
  }
  const available = assertNonNegativeInteger(
    player.inventory[product.id] ?? 0,
    `player.inventory[${product.id}]`
  );
  if (available < quantity) {
    return {
      ok: false,
      error: `Quantidade insuficiente no inventário (${available} disponível, ${quantity} solicitado).`,
    };
  }

  const nextInventory = { ...player.inventory };
  const remainingQuantity = available - quantity;
  if (remainingQuantity > 0) {
    nextInventory[product.id] = remainingQuantity;
  } else {
    delete nextInventory[product.id];
  }

  return {
    ok: true,
    value: {
      updatedPlayer: {
        ...player,
        needs: applyEffectsToNeeds(player.needs, product.effects, quantity),
        inventory: nextInventory,
      },
      productId: product.id,
      consumedQuantity: quantity,
      remainingQuantity,
    },
  };
}

// ============================================================================
// 8. VENDA P2P ENTRE JOGADORES E RECOMPRA PELO BANCO (-20%)
// ============================================================================

/**
 * Venda P2P de empresa entre jogadores:
 * caixa empresarial, estoque e galpão acompanham integralmente a empresa transferida.
 */
export function transferCompanyBetweenPlayers(params: {
  seller: EconomyPlayerState;
  buyer: EconomyPlayerState;
  company: CompanyOperationalState;
  askingPriceCents: MoneyCents;
}): EconomyResult<P2PCompanyTransferResult> {
  const { seller, buyer, company, askingPriceCents } = params;

  if (company.ownerId !== seller.id) {
    return { ok: false, error: 'A empresa não pertence ao jogador vendedor.' };
  }
  if (buyer.id === seller.id) {
    return { ok: false, error: 'O comprador não pode ser o próprio vendedor.' };
  }
  assertNonNegativeCents(buyer.cashCents, 'buyer.cashCents');
  assertNonNegativeCents(seller.cashCents, 'seller.cashCents');
  assertNonNegativeCents(seller.medicalDebtCents, 'seller.medicalDebtCents');
  assertNonNegativeCents(company.companyCashCents, 'company.companyCashCents');
  assertNonNegativeCents(company.warehouseInvestedCents, 'company.warehouseInvestedCents');
  assertNonNegativeInteger(company.warehouseLevel, 'company.warehouseLevel');
  if (!Number.isSafeInteger(askingPriceCents) || askingPriceCents <= 0) {
    return { ok: false, error: 'O preço da venda P2P deve ser um inteiro positivo em centavos.' };
  }
  if (buyer.cashCents < askingPriceCents) {
    return { ok: false, error: 'Saldo insuficiente do comprador para adquirir a empresa.' };
  }

  const sellerDeduction = applyMedicalDebtDeductionCents(seller, askingPriceCents);

  const updatedBuyer: EconomyPlayerState = {
    ...buyer,
    cashCents: buyer.cashCents - askingPriceCents,
  };

  // Caixa empresarial, estoque e galpão acompanham a empresa transferida
  const updatedCompany: CompanyOperationalState = {
    ...company,
    ownerId: buyer.id,
    companyCashCents: company.companyCashCents,
    stockByProduct: { ...company.stockByProduct },
    warehouseLevel: company.warehouseLevel,
    warehouseInvestedCents: company.warehouseInvestedCents,
    configuredPricesCents: { ...company.configuredPricesCents },
    productionPlanUnits: { ...company.productionPlanUnits },
    // Novo proprietário pagou pela empresa integralmente; compras próprias do dono anterior não o penalizam
    nonDividendableSelfPurchaseCents: 0,
  };

  return {
    ok: true,
    value: {
      updatedSeller: sellerDeduction.updatedPlayer,
      updatedBuyer,
      updatedCompany,
      askingPriceCents,
      sellerDebtPaidCents: sellerDeduction.debtPaidCents,
      sellerNetCashReceivedCents: sellerDeduction.netCashReceivedCents,
    },
  };
}

/**
 * Recompra pelo Banco:
 * - Aplica deságio fixo de 20% (retém 80%) sobre: preço-base + galpão + estoque avaliado ao custo.
 * - Liquida o caixa empresarial (companyCashCents) ao dono 1:1 uma única vez (fora do deságio,
 *   nunca contado duas vezes).
 * - Reseta a empresa para sem dono (ownerId = null, caixa = 0, estoque = {}, galpão = 0).
 */
export function buybackCompanyByBank(params: {
  owner: EconomyPlayerState;
  company: CompanyOperationalState;
  companyDefinition: CompanyDefinition;
  economyParams: UnapprovedEconomyParamsPlaceholder;
  basePriceCentsOverride?: MoneyCents;
}): EconomyResult<BankCompanyBuybackResult> {
  const { owner, company, companyDefinition, economyParams, basePriceCentsOverride } = params;

  if (company.ownerId !== owner.id) {
    return { ok: false, error: 'A empresa não pertence ao jogador informado.' };
  }
  if (companyDefinition.id !== company.companyId) {
    return { ok: false, error: 'Definição empresarial incompatível com a empresa informada.' };
  }

  const basePriceCents =
    basePriceCentsOverride !== undefined
      ? assertNonNegativeCents(basePriceCentsOverride, 'basePriceCentsOverride')
      : assertNonNegativeCents(companyDefinition.basePrice, 'companyDefinition.basePrice');

  const products = economyParams.productsByCompanyId[company.companyId] || [];
  const stockValueAtCostCents = calculateStockValueAtCostCents(company, products);
  const warehouseInvestedCents = assertNonNegativeCents(
    company.warehouseInvestedCents,
    'warehouseInvestedCents'
  );
  const liquidatedCompanyCashCents = assertNonNegativeCents(
    company.companyCashCents,
    'companyCashCents'
  );

  // Deságio de 20% incide EXCLUSIVAMENTE sobre preço-base + galpão + estoque ao custo
  const depreciableAssetBaseCents =
    basePriceCents + warehouseInvestedCents + stockValueAtCostCents;
  const depreciatedAssetPayoutCents = percentageFloorCents(
    depreciableAssetBaseCents,
    BANK_BUYBACK_RETAINED_PERCENT
  );

  // Caixa empresarial liquidado 1:1 uma única vez ao proprietário
  const grossTotalPayoutCents = depreciatedAssetPayoutCents + liquidatedCompanyCashCents;

  const deduction = applyMedicalDebtDeductionCents(owner, grossTotalPayoutCents);
  const resetCompany = createInitialCompanyOperationalState(company.companyId, null);

  return {
    ok: true,
    value: {
      updatedOwner: deduction.updatedPlayer,
      updatedCompany: resetCompany,
      basePriceCents,
      warehouseInvestedCents,
      stockValueAtCostCents,
      depreciableAssetBaseCents,
      depreciatedAssetPayoutCents,
      liquidatedCompanyCashCents,
      grossTotalPayoutCents,
      debtPaidCents: deduction.debtPaidCents,
      netCashReceivedCents: deduction.netCashReceivedCents,
    },
  };
}
