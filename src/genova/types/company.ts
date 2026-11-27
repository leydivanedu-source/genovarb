import { DistrictId } from './game';

export type CompanyTier = 'economic' | 'intermediate' | 'premium';

export type EconomicCategory =
  | 'servicos_comercio'
  | 'saude'
  | 'lazer'
  | 'dia_a_dia';

export interface CompanyDefinition {
  id: string;
  name: string;
  districtId: DistrictId;
  category: EconomicCategory;
  categoryLabel: string;
  businessType: string;
  sector: string;
  tier: CompanyTier;
  basePrice: number;
}

export type CompanyOwnershipState = Record<string, number | null>;
export type CompanyPlacementsState = Record<string, string>;

/**
 * Sistema de Corretoras, Revenda e Negociação P2P (GENOVA v1.2.3).
 */
export interface PendingCompanyResaleOffer {
  companyId: string;
  sellerPlayerId: number;
  targetBuyerPlayerId?: number | null; // null = oferta aberta / devolução ao mercado
  askingPrice: number;
  createdAt: number;
}

/**
 * Requisitos de Aquisição e Disponibilidade Dinâmica (GENOVA v1.2.4).
 */
export type CompanyRequirementType = 'net_worth' | 'laps' | 'sector';

export interface CompanyRequirement {
  type: CompanyRequirementType;
  threshold?: number;
  targetSector?: 'tech' | 'market' | 'finance' | 'governance' | string;
  targetSectorLabel?: string;
  description: string;
}

export interface RequirementEvaluation {
  type: CompanyRequirementType;
  fulfilled: boolean;
  required: boolean;
  currentValueText: string;
  targetValueText: string;
  description: string;
}

export interface CompanyAcquisitionStatus {
  canAfford: boolean;
  meetsRequirements: boolean;
  isAvailableSeason: boolean;
  isOwned: boolean;
  ownerId: number | null;
  evaluations: RequirementEvaluation[];
  blockingReasons: string[];
}

export type MarketEventId = 'tech_boom' | 'finance_liquidity' | 'esg_mandate';

export interface MarketEventDefinition {
  id: MarketEventId;
  name: string;
  triggerSeason: number;
  description: string;
  unlockedCompanyIds: string[];
}

