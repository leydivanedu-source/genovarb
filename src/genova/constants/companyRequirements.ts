import {
  CompanyDefinition,
  CompanyOwnershipState,
  CompanyRequirement,
  RequirementEvaluation,
  CompanyAcquisitionStatus,
  MarketEventId,
  MarketEventDefinition,
} from '../types/company';
import { Player } from '../types/game';
import { COMPANIES_CATALOG, COMPANIES_MAP } from './companies';
import { formatCurrencyCents } from '../utils/currency';

/**
 * GENOVA v1.2.4 — REQUISITOS DE AQUISIÇÃO E DISPONIBILIDADE DINÂMICA
 * 
 * Regra do Patrimônio Líquido:
 * Saldo em caixa ('cash') + soma dos valores originais de aquisição ('basePrice')
 * das empresas que o jogador atualmente possui. Não inclui upgrades, nem ofertas P2P,
 * nem deságio de 20% das corretoras.
 */
export function calculateNetWorth(
  player: Player,
  companyOwnership: CompanyOwnershipState,
  companies: CompanyDefinition[] = COMPANIES_CATALOG
): number {
  let portfolioValue = 0;
  for (const comp of companies) {
    if (companyOwnership[comp.id] === player.id) {
      portfolioValue += comp.basePrice;
    }
  }
  return player.cash + portfolioValue;
}

/**
 * Verifica se um jogador possui ao menos uma empresa em um setor ou distrito específico.
 * Setores correspondentes no catálogo:
 * - Tech: 'tech' (distrito) ou 'Software', 'Infraestrutura', 'DeepTech' (setor)
 * - Market: 'market' (distrito) ou 'Marketing', 'Logística', 'E-commerce' (setor)
 * - Finance: 'finance' (distrito) ou 'Crédito', 'Investimentos', 'Mercado de Capitais' (setor)
 * - Governance: 'governance' (distrito) ou 'Auditoria Ambiental', 'Energia Limpa', 'Governança Global' (setor)
 */
export function hasCompanyInSector(
  player: Player,
  targetSectorOrDistrict: string,
  companyOwnership: CompanyOwnershipState,
  companies: CompanyDefinition[] = COMPANIES_CATALOG
): boolean {
  const targetLower = targetSectorOrDistrict.toLowerCase().trim();
  const normalizedTargets = [targetLower];
  if (targetLower === 'tech' || targetLower === 'dia_a_dia') {
    normalizedTargets.push('tech', 'dia_a_dia');
  } else if (
    targetLower === 'market' ||
    targetLower === 'servicos_comercio' ||
    targetLower === 'servicos' ||
    targetLower === 'comercio'
  ) {
    normalizedTargets.push('market', 'servicos_comercio', 'serviços e comércio');
  } else if (targetLower === 'finance' || targetLower === 'lazer') {
    normalizedTargets.push('finance', 'lazer');
  } else if (
    targetLower === 'governance' ||
    targetLower === 'saude' ||
    targetLower === 'saúde'
  ) {
    normalizedTargets.push('governance', 'saude', 'saúde');
  }

  for (const comp of companies) {
    if (companyOwnership[comp.id] === player.id) {
      for (const t of normalizedTargets) {
        const districtMatch = comp.districtId.toLowerCase() === t;
        const categoryMatch = comp.category?.toLowerCase() === t;
        const categoryLabelMatch = comp.categoryLabel?.toLowerCase().includes(t);
        const sectorMatch = comp.sector.toLowerCase().includes(t);
        const businessTypeMatch = comp.businessType?.toLowerCase().includes(t);
        if (districtMatch || categoryMatch || categoryLabelMatch || sectorMatch || businessTypeMatch) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Retorna a lista de setores/distritos que o jogador possui empresas atualmente
 */
export function getPlayerOwnedDistricts(
  player: Player,
  companyOwnership: CompanyOwnershipState,
  companies: CompanyDefinition[] = COMPANIES_CATALOG
): string[] {
  const districts = new Set<string>();
  for (const comp of companies) {
    if (companyOwnership[comp.id] === player.id) {
      districts.add(comp.districtId);
    }
  }
  return Array.from(districts);
}

/**
 * Mapeamento dos requisitos de aquisição das 12 empresas (Nova Classificação Empresarial):
 * - Econômicas (§150,00): 0 requisitos adicionais.
 * - Intermediárias (§600,00): 1 requisito não monetário específico (voltas ou setor/categoria prévia).
 * - Premium (§1.000,00): 2 requisitos não monetários combinados (voltas e setor/categoria prévia).
 */
export const COMPANY_REQUIREMENTS_MAP: Record<string, CompanyRequirement[]> = {
  // --- ECONÔMICAS (§150,00) ---
  'comp-mkt-01': [],  // Mercado Central Genova: sem requisitos
  'comp-gov-01': [],  // Farmácia BioSaúde Popular: sem requisitos
  'comp-fin-01': [],  // Cine Teatro Paradiso: sem requisitos
  'comp-tech-01': [], // Lavanderia Express Clean: sem requisitos

  // --- INTERMEDIÁRIAS (§600,00) ---
  'comp-mkt-02': [
    // Padaria Artesanal Pão Dourado (Padaria)
    {
      type: 'laps',
      threshold: 1,
      description: '≥ 1 volta completa no tabuleiro',
    },
  ],
  'comp-gov-02': [
    // Clínica Médica Integrada (Clínica)
    {
      type: 'sector',
      targetSector: 'servicos_comercio',
      targetSectorLabel: 'Serviços e comércio',
      description: 'Possuir empresa da categoria Serviços e comércio',
    },
  ],
  'comp-fin-02': [
    // Academia IronFit Pro (Academia)
    {
      type: 'sector',
      targetSector: 'dia_a_dia',
      targetSectorLabel: 'Dia a dia',
      description: 'Possuir empresa da categoria Dia a dia',
    },
  ],
  'comp-tech-02': [
    // Mobilidade Urbana Express (Transporte)
    {
      type: 'laps',
      threshold: 1,
      description: '≥ 1 volta completa no tabuleiro',
    },
  ],

  // --- PREMIUM (§1.000,00) ---
  'comp-mkt-03': [
    // Restaurante Terraço Gourmet (Restaurante)
    {
      type: 'laps',
      threshold: 1,
      description: '≥ 1 volta completa no tabuleiro',
    },
    {
      type: 'sector',
      targetSector: 'dia_a_dia',
      targetSectorLabel: 'Dia a dia',
      description: 'Possuir empresa da categoria Dia a dia',
    },
  ],
  'comp-gov-03': [
    // Hospital Metropolitano Samaritano (Hospital)
    {
      type: 'laps',
      threshold: 2,
      description: '≥ 2 voltas completas no tabuleiro',
    },
    {
      type: 'sector',
      targetSector: 'lazer',
      targetSectorLabel: 'Lazer',
      description: 'Possuir empresa da categoria Lazer',
    },
  ],
  'comp-fin-03': [
    // EcoParque Aventura & Natureza (Parque)
    {
      type: 'laps',
      threshold: 2,
      description: '≥ 2 voltas completas no tabuleiro',
    },
    {
      type: 'sector',
      targetSector: 'servicos_comercio',
      targetSectorLabel: 'Serviços e comércio',
      description: 'Possuir empresa da categoria Serviços e comércio',
    },
  ],
  'comp-tech-03': [
    // Hipermercado Gran Genova (Supermercado)
    {
      type: 'laps',
      threshold: 1,
      description: '≥ 1 volta completa no tabuleiro',
    },
    {
      type: 'sector',
      targetSector: 'servicos_comercio',
      targetSectorLabel: 'Serviços e comércio',
      description: 'Possuir empresa da categoria Serviços e comércio',
    },
  ],
};

/**
 * Configuração de disponibilidade permanente vs sazonal.
 * As 4 empresas econômicas e empresas fundamentais estão sempre disponíveis para aquisição.
 * Empresas avançadas e premium são liberadas conforme a Temporada avança ou Eventos ocorrem.
 */
export const PERMANENT_COMPANY_IDS = new Set<string>([
  'comp-tech-01',
  'comp-mkt-01',
  'comp-fin-01',
  'comp-gov-01',
  'comp-tech-02',
  'comp-mkt-02',
]);

export interface SeasonalCompanyRule {
  minSeason: number;
  requiredEvent?: MarketEventId;
  label: string;
}

export const SEASONAL_AVAILABILITY_CONFIG: Record<string, SeasonalCompanyRule> = {
  'comp-tech-03': {
    minSeason: 2,
    requiredEvent: 'tech_boom',
    label: 'Temporada 2+ · Hipermercado',
  },
  'comp-mkt-03': {
    minSeason: 2,
    requiredEvent: 'tech_boom',
    label: 'Temporada 2+ · Restaurante',
  },
  'comp-fin-02': {
    minSeason: 3,
    requiredEvent: 'finance_liquidity',
    label: 'Temporada 3+ · Academia',
  },
  'comp-fin-03': {
    minSeason: 3,
    requiredEvent: 'finance_liquidity',
    label: 'Temporada 3+ · EcoParque',
  },
  'comp-gov-02': {
    minSeason: 4,
    requiredEvent: 'esg_mandate',
    label: 'Temporada 4+ · Clínica',
  },
  'comp-gov-03': {
    minSeason: 4,
    requiredEvent: 'esg_mandate',
    label: 'Temporada 4+ · Hospital',
  },
};

/**
 * Eventos determinísticos de mercado ativados automaticamente por transição de temporada
 */
export const MARKET_EVENTS_CONFIG: MarketEventDefinition[] = [
  {
    id: 'tech_boom',
    name: 'Expansão Comercial & Varejo',
    triggerSeason: 2,
    description: 'Abertura para aquisições do Hipermercado Gran Genova e Restaurante Terraço Gourmet.',
    unlockedCompanyIds: ['comp-tech-03', 'comp-mkt-03'],
  },
  {
    id: 'finance_liquidity',
    name: 'Desenvolvimento Urbano & Lazer',
    triggerSeason: 3,
    description: 'Desbloqueio de investimentos em academias de ponta e grandes parques de lazer.',
    unlockedCompanyIds: ['comp-fin-02', 'comp-fin-03'],
  },
  {
    id: 'esg_mandate',
    name: 'Polo de Saúde & Bem-Estar',
    triggerSeason: 4,
    description: 'Desbloqueio para aquisições de clínicas especializadas e do Hospital Metropolitano.',
    unlockedCompanyIds: ['comp-gov-02', 'comp-gov-03'],
  },
];

/**
 * Consulta se uma empresa está atualmente aberta para aquisição no mercado.
 * REGRA CRÍTICA: Se a empresa já pertence a um jogador, ela NUNCA é confiscada ou bloqueada de sua posse!
 */
export function isCompanySeasonallyAvailable(
  companyId: string,
  currentSeason: number = 1,
  activatedEvents: string[] = []
): boolean {
  if (PERMANENT_COMPANY_IDS.has(companyId)) {
    return true;
  }
  const config = SEASONAL_AVAILABILITY_CONFIG[companyId];
  if (!config) return true;

  if (currentSeason >= config.minSeason) return true;
  if (config.requiredEvent && activatedEvents.includes(config.requiredEvent)) return true;

  return false;
}

/**
 * Avalia integralmente o status de aquisição de uma empresa para um determinado jogador
 */
export function evaluateCompanyAcquisitionStatus(
  company: CompanyDefinition,
  player: Player,
  companyOwnership: CompanyOwnershipState,
  currentSeason: number = 1,
  activatedEvents: string[] = []
): CompanyAcquisitionStatus {
  const ownerId = companyOwnership[company.id] ?? null;
  const isOwned = ownerId !== null;
  const canAfford = player.cash >= company.basePrice;
  const isAvailableSeason = isCompanySeasonallyAvailable(company.id, currentSeason, activatedEvents);

  const netWorth = calculateNetWorth(player, companyOwnership);
  const requirements = COMPANY_REQUIREMENTS_MAP[company.id] || [];
  const evaluations: RequirementEvaluation[] = [];
  const blockingReasons: string[] = [];

  let meetsRequirements = true;

  for (const req of requirements) {
    if (req.type === 'net_worth') {
      const threshold = req.threshold || 0;
      const fulfilled = netWorth >= threshold;
      evaluations.push({
        type: 'net_worth',
        required: true,
        fulfilled,
        currentValueText: formatCurrencyCents(netWorth),
        targetValueText: `≥ ${formatCurrencyCents(threshold)}`,
        description: req.description,
      });
      if (!fulfilled) {
        meetsRequirements = false;
        blockingReasons.push(
          `Patrimônio líquido insuficiente (${formatCurrencyCents(netWorth)} de ${formatCurrencyCents(threshold)} exigidos).`
        );
      }
    } else if (req.type === 'laps') {
      const threshold = req.threshold || 1;
      const fulfilled = player.lapsCompleted >= threshold;
      evaluations.push({
        type: 'laps',
        required: true,
        fulfilled,
        currentValueText: `${player.lapsCompleted} volta(s)`,
        targetValueText: `≥ ${threshold} volta(s)`,
        description: req.description,
      });
      if (!fulfilled) {
        meetsRequirements = false;
        blockingReasons.push(`Voltas completas insuficientes (${player.lapsCompleted} de ${threshold} exigidas).`);
      }
    } else if (req.type === 'sector') {
      const target = req.targetSector || '';
      const label = req.targetSectorLabel || target;
      const fulfilled = hasCompanyInSector(player, target, companyOwnership);
      evaluations.push({
        type: 'sector',
        required: true,
        fulfilled,
        currentValueText: fulfilled ? `Possui setor ${label}` : `Não possui empresa no setor ${label}`,
        targetValueText: `Setor ${label}`,
        description: req.description,
      });
      if (!fulfilled) {
        meetsRequirements = false;
        blockingReasons.push(`Requer propriedade de ao menos 1 empresa no setor ${label}.`);
      }
    }
  }

  if (isOwned) {
    blockingReasons.push('Empresa já adquirida por outro jogador.');
  } else if (!isAvailableSeason) {
    const config = SEASONAL_AVAILABILITY_CONFIG[company.id];
    blockingReasons.push(`Empresa bloqueada nesta temporada (disponível a partir da ${config?.label || 'Temporada seguinte'}).`);
  }

  if (!canAfford) {
    blockingReasons.push(
      `Saldo em caixa insuficiente (${formatCurrencyCents(player.cash)} de ${formatCurrencyCents(company.basePrice)} necessários).`
    );
  }

  return {
    canAfford,
    meetsRequirements,
    isAvailableSeason,
    isOwned,
    ownerId,
    evaluations,
    blockingReasons,
  };
}

/**
 * Lógica do avanço sincronizado de temporada (Seção 4 da v1.2.4):
 * Retorna true se e somente se TODOS os jogadores ativos completaram ao menos 1 volta na temporada atual.
 */
export function checkAllPlayersCompletedSeasonLap(
  activePlayers: Player[],
  seasonLapsCompleted: Record<number, number>
): boolean {
  if (!activePlayers || activePlayers.length === 0) return false;
  return activePlayers.every((p) => (seasonLapsCompleted[p.id] || 0) >= 1);
}

export interface SeasonTransitionResult {
  transitionOccurred: boolean;
  nextSeason: number;
  nextSeasonLaps: Record<number, number>;
  newActivatedEvents: MarketEventId[];
}

/**
 * Função pura de transição de temporada e registro de voltas (GENOVA v1.2.4).
 * Não executa efeitos colaterais, não chama setters e não altera referências externas.
 * É 100% determinística, idempotente e segura contra dupla invocação do React Strict Mode.
 */
export function computeLapAndSeasonTransition(
  playerId: number,
  currentSeason: number,
  currentSeasonLaps: Record<number, number>,
  activePlayers: Player[],
  currentlyActivatedEvents: string[] = []
): SeasonTransitionResult {
  const updatedLaps: Record<number, number> = {
    ...currentSeasonLaps,
    [playerId]: (currentSeasonLaps[playerId] || 0) + 1,
  };

  const allCompleted =
    activePlayers.length > 0 &&
    activePlayers.every((p) => (updatedLaps[p.id] || 0) >= 1);

  if (allCompleted) {
    const nextSeason = currentSeason + 1;
    const resetSeasonLaps: Record<number, number> = {};
    for (const p of activePlayers) {
      resetSeasonLaps[p.id] = 0;
    }

    const newEvents: MarketEventId[] = [];
    for (const evt of MARKET_EVENTS_CONFIG) {
      if (
        evt.triggerSeason === nextSeason &&
        !currentlyActivatedEvents.includes(evt.id)
      ) {
        newEvents.push(evt.id);
      }
    }

    return {
      transitionOccurred: true,
      nextSeason,
      nextSeasonLaps: resetSeasonLaps,
      newActivatedEvents: newEvents,
    };
  }

  return {
    transitionOccurred: false,
    nextSeason: currentSeason,
    nextSeasonLaps: updatedLaps,
    newActivatedEvents: [],
  };
}
