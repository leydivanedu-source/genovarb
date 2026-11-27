import { EconomicCategory } from './company';
import { PlayerNeeds } from './game';
import { MoneyCents } from '../utils/currency';

/**
 * GENOVA — Tipos da Camada Pura de Economia em Centavos (Fase 2B — Bloco A)
 */

export type ProductPurchaseMode = 'immediate_use' | 'inventory';

/**
 * Estrutura parametrizada de produto — marcada explicitamente como placeholder não aprovado
 * até a definição oficial do catálogo operacional pelo idealizador.
 */
export interface UnapprovedCatalogProductPlaceholder {
  readonly id: string;
  readonly companyId: string;
  readonly name: string;
  readonly category: EconomicCategory;
  readonly unitCostCents: MoneyCents;
  readonly effects: Partial<PlayerNeeds>;
  readonly isUnapprovedPlaceholder: true;
}

/**
 * Nível de galpão parametrizado — único upgrade no escopo da Fase 2.
 * Valores de capacidade e custo são placeholders não aprovados.
 */
export interface UnapprovedWarehouseTierPlaceholder {
  readonly level: number;
  readonly capacityUnits: number;
  readonly upgradeCostCents: MoneyCents;
  readonly isUnapprovedPlaceholder: true;
}

/**
 * Conjunto parametrizado de parâmetros operacionais não aprovados injetável no motor econômico.
 */
export interface UnapprovedEconomyParamsPlaceholder {
  readonly isUnapprovedPlaceholder: true;
  readonly productsByCompanyId: Readonly<Record<string, readonly UnapprovedCatalogProductPlaceholder[]>>;
  readonly warehouseTiers: readonly UnapprovedWarehouseTierPlaceholder[];
  readonly maxProductionBudgetCents?: MoneyCents;
}

/**
 * Estado operacional individual de uma empresa no motor econômico (caixa separado, estoque e galpão).
 */
export interface CompanyOperationalState {
  companyId: string;
  ownerId: number | null;
  companyCashCents: MoneyCents;
  productionBudgetCents: MoneyCents;
  dividendRatePercent: number; // Inteiro 0..30
  configuredPricesCents: Record<string, MoneyCents>; // productId -> preço em [custo, 2*custo]
  productionPlanUnits: Record<string, number>; // productId -> quantidade alvo por volta
  stockByProduct: Record<string, number>; // productId -> unidades em estoque
  warehouseLevel: number;
  warehouseInvestedCents: MoneyCents;
  /**
   * Parcela do caixa empresarial oriunda de compras próprias do dono.
   * Nunca entra na base de dividendos, lucro consolidado ou pontuação.
   */
  nonDividendableSelfPurchaseCents: MoneyCents;
  cumulativeExternalRevenueCents: MoneyCents;
  cumulativeSelfPurchaseCents: MoneyCents;
}

export type CompaniesOperationalStateMap = Record<string, CompanyOperationalState>;

/**
 * Recorte econômico puro do jogador em centavos inteiros.
 */
export interface EconomyPlayerState {
  id: number;
  name: string;
  positionTileId: string;
  cashCents: MoneyCents;
  medicalDebtCents: MoneyCents;
  score: number;
  lapsCompleted: number;
  lapBacktrackDebt: number;
  needs: PlayerNeeds;
  /**
   * Inventário pessoal ilimitado, sem validade e sem transferência entre jogadores.
   */
  inventory: Record<string, number>;
}

export interface EconomyActionFailure {
  ok: false;
  error: string;
}

export interface EconomyActionSuccess<T> {
  ok: true;
  value: T;
}

export type EconomyResult<T> = EconomyActionSuccess<T> | EconomyActionFailure;

export interface MedicalDebtDeductionCentsResult {
  updatedPlayer: EconomyPlayerState;
  debtPaidCents: MoneyCents;
  netCashReceivedCents: MoneyCents;
}

export interface CapitalContributionResult {
  updatedPlayer: EconomyPlayerState;
  updatedCompany: CompanyOperationalState;
  contributedCents: MoneyCents;
}

export interface WarehouseExpansionResult {
  updatedCompany: CompanyOperationalState;
  previousLevel: number;
  newLevel: number;
  upgradeCostCents: MoneyCents;
  newCapacityUnits: number;
}

export interface CompanyLapSettlementReport {
  companyId: string;
  startingCashCents: MoneyCents;
  reservedBudgetCents: MoneyCents;
  freeCashAfterReserveCents: MoneyCents;
  dividendBaseCents: MoneyCents;
  dividendPaidCents: MoneyCents;
  dividendDebtDeductedCents: MoneyCents;
  dividendNetToOwnerCents: MoneyCents;
  producedUnitsByProduct: Record<string, number>;
  actualProductionCostCents: MoneyCents;
  unusedReservedBudgetCents: MoneyCents;
  endingCashCents: MoneyCents;
}

export interface OfficialLapCrossingResult {
  updatedPlayer: EconomyPlayerState;
  updatedCompanies: CompaniesOperationalStateMap;
  isOfficialLap: boolean;
  blockedByBacktrackDebt: boolean;
  companyReports: CompanyLapSettlementReport[];
  totalDividendsGrossCents: MoneyCents;
  totalDividendsDebtPaidCents: MoneyCents;
  totalDividendsNetCashCents: MoneyCents;
}

export interface ProductPurchaseResult {
  updatedBuyer: EconomyPlayerState;
  updatedCompany: CompanyOperationalState;
  isUnownedCompany: boolean;
  isSelfPurchase: boolean;
  unitPriceCents: MoneyCents;
  productTotalCents: MoneyCents;
  deliveryDistanceTiles: number;
  deliveryFreightCents: MoneyCents;
  totalDueCents: MoneyCents;
  paidFromCashCents: MoneyCents;
  addedMedicalDebtCents: MoneyCents;
  bankProductRevenueCents: MoneyCents;
  bankFreightRevenueCents: MoneyCents;
  bankMedicalAdvanceToCompanyCents: MoneyCents;
  companyReceivedCents: MoneyCents;
  consolidatedProfitDeltaCents: MoneyCents;
  scoreDelta: number;
}

export interface InventoryConsumptionResult {
  updatedPlayer: EconomyPlayerState;
  productId: string;
  consumedQuantity: number;
  remainingQuantity: number;
}

export interface P2PCompanyTransferResult {
  updatedSeller: EconomyPlayerState;
  updatedBuyer: EconomyPlayerState;
  updatedCompany: CompanyOperationalState;
  askingPriceCents: MoneyCents;
  sellerDebtPaidCents: MoneyCents;
  sellerNetCashReceivedCents: MoneyCents;
}

export interface BankCompanyBuybackResult {
  updatedOwner: EconomyPlayerState;
  updatedCompany: CompanyOperationalState;
  basePriceCents: MoneyCents;
  warehouseInvestedCents: MoneyCents;
  stockValueAtCostCents: MoneyCents;
  depreciableAssetBaseCents: MoneyCents;
  depreciatedAssetPayoutCents: MoneyCents;
  liquidatedCompanyCashCents: MoneyCents;
  grossTotalPayoutCents: MoneyCents;
  debtPaidCents: MoneyCents;
  netCashReceivedCents: MoneyCents;
}
