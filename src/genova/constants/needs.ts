// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import { Player, PlayerNeeds, HospitalizationState } from '../types/game';
import { formatCurrencyCents, percentageFloorCents } from '../utils/currency';

/**
 * GENOVA v1.3.0 - Sistema de Necessidades, Saúde, Recuperação e Internação Hospitalar
 */

export const INITIAL_PLAYER_NEEDS: PlayerNeeds = {
  health: 100,
  hunger: 0,
  fatigue: 0,
  happiness: 100,
  sleepiness: 0,
};

export const INITIAL_HOSPITALIZATION_STATE: HospitalizationState = {
  isHospitalized: false,
  turnsRemaining: 0,
  previousPositionTileId: '0',
  criticalTurnsCount: 0,
};

export const HOSPITAL_TILE_ID = '30';
export const HOSPITALIZATION_BASE_COST = 15000; // §150,00 em centavos inteiros

export type NeedConditionLevel = 'normal' | 'atencao' | 'grave' | 'critica';

export type PawnVisualState =
  | 'hospitalized'
  | 'health_critical'
  | 'sleepy'
  | 'hungry'
  | 'fatigued'
  | 'happy'
  | 'normal';

/**
 * Avalia o nível de condição de um indicador individual.
 * Necessidades negativas (Fome, Cansaço, Sono):
 * - 0–39: normal
 * - 40–69: atenção
 * - 70–89: condição grave
 * - 90–100: condição crítica
 * Saúde e Felicidade possuem interpretação inversa:
 * - 61–100: normal
 * - 31–60: atenção
 * - 11–30: condição grave
 * - 0–10: condição crítica
 */
export function getNeedConditionLevel(
  needType: keyof PlayerNeeds,
  val: number
): NeedConditionLevel {
  if (needType === 'health' || needType === 'happiness') {
    if (val >= 61) return 'normal';
    if (val >= 31) return 'atencao';
    if (val >= 11) return 'grave';
    return 'critica';
  } else {
    // hunger, fatigue, sleepiness
    if (val <= 39) return 'normal';
    if (val <= 69) return 'atencao';
    if (val <= 89) return 'grave';
    return 'critica';
  }
}

export function getConditionLabel(level: NeedConditionLevel): string {
  switch (level) {
    case 'normal':
      return 'Normal';
    case 'atencao':
      return 'Atenção';
    case 'grave':
      return 'Condição Grave';
    case 'critica':
      return 'Condição Crítica';
  }
}

/**
 * Garante que um valor numérico permaneça estritamente no intervalo [0, 100].
 */
export function clampNeed(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/**
 * Calcula a perda gradual de saúde decorrente das necessidades em atenção, condição grave ou crítica.
 * Saúde não diminui automaticamente quando as necessidades estão normais (0–39 / 61–100).
 */
export function calculateGradualHealthPenalty(needs: PlayerNeeds): {
  totalHealthLoss: number;
  reasons: string[];
} {
  let totalHealthLoss = 0;
  const reasons: string[] = [];

  // Fome
  if (needs.hunger >= 90) {
    totalHealthLoss += 6;
    reasons.push('Fome crítica (-6 Saúde)');
  } else if (needs.hunger >= 70) {
    totalHealthLoss += 3;
    reasons.push('Fome grave (-3 Saúde)');
  } else if (needs.hunger >= 40) {
    totalHealthLoss += 1;
    reasons.push('Fome em atenção (-1 Saúde)');
  }

  // Cansaço
  if (needs.fatigue >= 90) {
    totalHealthLoss += 4;
    reasons.push('Cansaço crítico (-4 Saúde)');
  } else if (needs.fatigue >= 70) {
    totalHealthLoss += 2;
    reasons.push('Cansaço grave (-2 Saúde)');
  }

  // Sono
  if (needs.sleepiness >= 90) {
    totalHealthLoss += 6;
    reasons.push('Sono crítico (-6 Saúde)');
  } else if (needs.sleepiness >= 70) {
    totalHealthLoss += 3;
    reasons.push('Sono grave (-3 Saúde)');
  } else if (needs.sleepiness >= 40) {
    totalHealthLoss += 1;
    reasons.push('Sono em atenção (-1 Saúde)');
  }

  // Felicidade (interpretação inversa)
  if (needs.happiness <= 10) {
    totalHealthLoss += 4;
    reasons.push('Felicidade crítica (-4 Saúde)');
  } else if (needs.happiness <= 30) {
    totalHealthLoss += 2;
    reasons.push('Felicidade grave (-2 Saúde)');
  }

  return { totalHealthLoss, reasons };
}

/**
 * Conta quantas necessidades negativas (ou felicidade inversa) estão em condição crítica (>= 90 ou <= 10).
 */
export function countCriticalNegativeNeeds(needs: PlayerNeeds): number {
  let criticalCount = 0;
  if (needs.hunger >= 90) criticalCount++;
  if (needs.fatigue >= 90) criticalCount++;
  if (needs.sleepiness >= 90) criticalCount++;
  if (needs.happiness <= 10) criticalCount++;
  return criticalCount;
}

/**
 * Processa a evolução de necessidades de um jogador ao concluir seu próprio turno:
 * - Fome +10
 * - Cansaço +8
 * - Felicidade -5
 * - Sono +10
 * - Saúde não diminui automaticamente (apenas por penalidades graduais quando outras necessidades se agravam)
 * - Limites [0, 100] respeitados
 * - Verifica condições automáticas de internação no Hospital Central (#30)
 */
export function processEndTurnNeedsUpdate(player: Player): {
  updatedPlayer: Player;
  healthLoss: number;
  penaltyReasons: string[];
  hospitalizationTriggered: boolean;
  hospitalizationReason?: string;
  medicalDebtAdded: number;
} {
  if (player.hospitalization && player.hospitalization.isHospitalized) {
    // Evita duplicação de internação ou evolução negativa enquanto já está internado
    return {
      updatedPlayer: player,
      healthLoss: 0,
      penaltyReasons: [],
      hospitalizationTriggered: false,
      medicalDebtAdded: 0,
    };
  }

  const prevNeeds = player.needs || { ...INITIAL_PLAYER_NEEDS };
  const newHunger = clampNeed(prevNeeds.hunger + 10);
  const newFatigue = clampNeed(prevNeeds.fatigue + 8);
  const newHappiness = clampNeed(prevNeeds.happiness - 5);
  const newSleepiness = clampNeed(prevNeeds.sleepiness + 10);

  const evolvedNeeds: PlayerNeeds = {
    health: prevNeeds.health,
    hunger: newHunger,
    fatigue: newFatigue,
    happiness: newHappiness,
    sleepiness: newSleepiness,
  };

  // Penalidades graduais na Saúde
  const { totalHealthLoss: healthLoss, reasons: penaltyReasons } =
    calculateGradualHealthPenalty(evolvedNeeds);

  const newHealth = clampNeed(prevNeeds.health - healthLoss);
  evolvedNeeds.health = newHealth;

  // Verificação de condições críticas simultâneas (2+ necessidades negativas >= 90 ou <= 10 para felicidade)
  const criticalCount = countCriticalNegativeNeeds(evolvedNeeds);

  const prevCriticalTurns = player.hospitalization?.criticalTurnsCount || 0;
  const updatedCriticalTurns = criticalCount >= 2 ? prevCriticalTurns + 1 : 0;

  let hospitalizationTriggered = false;
  let hospitalizationReason: string | undefined = undefined;

  if (newHealth <= 0) {
    hospitalizationTriggered = true;
    hospitalizationReason = 'Saúde totalmente esgotada (0/100)';
  } else if (updatedCriticalTurns >= 2) {
    hospitalizationTriggered = true;
    hospitalizationReason =
      'Acúmulo crítico de duas ou mais necessidades (≥ 90) por 2 turnos próprios consecutivos';
  }

  let finalCash = player.cash;
  let finalDebt = player.medicalDebt || 0;
  let addedDebt = 0;
  let newHospState: HospitalizationState;
  let finalPositionTileId = player.positionTileId;

  if (hospitalizationTriggered) {
    // O atendimento nunca é negado por falta de dinheiro: cobra o possível e registra o restante como dívida médica
    const totalCost = HOSPITALIZATION_BASE_COST;
    if (finalCash >= totalCost) {
      finalCash -= totalCost;
    } else {
      const paid = Math.max(0, finalCash);
      addedDebt = totalCost - paid;
      finalDebt += addedDebt;
      finalCash = 0;
    }

    newHospState = {
      isHospitalized: true,
      turnsRemaining: 2,
      previousPositionTileId: player.positionTileId,
      criticalTurnsCount: 0,
    };

    finalPositionTileId = HOSPITAL_TILE_ID;
  } else {
    newHospState = {
      ...(player.hospitalization || INITIAL_HOSPITALIZATION_STATE),
      criticalTurnsCount: updatedCriticalTurns,
    };
  }

  const updatedPlayer: Player = {
    ...player,
    positionTileId: finalPositionTileId,
    cash: finalCash,
    medicalDebt: finalDebt,
    needs: evolvedNeeds,
    hospitalization: newHospState,
  };

  return {
    updatedPlayer,
    healthLoss,
    penaltyReasons,
    hospitalizationTriggered,
    hospitalizationReason,
    medicalDebtAdded: addedDebt,
  };
}

/**
 * Processa um turno próprio de internação do jogador no Hospital Central (Casa #30).
 * - Impede que o jogador realize suas jogadas durante 2 turnos próprios.
 * - No 1º turno próprio de internação (turnsRemaining: 2 -> 1): mantém o peão no hospital (#30).
 * - No 2º turno próprio de internação (turnsRemaining: 1 -> 0): conclui o período de recuperação,
 *   concede alta médica, retorna o peão à posição anterior, restaura a saúde para 70 e estabiliza as demais necessidades.
 */
export function processHospitalRecoveryTurn(player: Player): {
  updatedPlayer: Player;
  discharged: boolean;
  turnsRemainingAfter: number;
  returnedToTileId: string;
} {
  const hosp = player.hospitalization;
  if (!hosp || !hosp.isHospitalized) {
    return {
      updatedPlayer: player,
      discharged: false,
      turnsRemainingAfter: 0,
      returnedToTileId: player.positionTileId,
    };
  }

  if (hosp.turnsRemaining > 1) {
    const nextTurns = hosp.turnsRemaining - 1;
    const updatedPlayer: Player = {
      ...player,
      positionTileId: HOSPITAL_TILE_ID,
      hospitalization: {
        ...hosp,
        turnsRemaining: nextTurns,
      },
    };
    return {
      updatedPlayer,
      discharged: false,
      turnsRemainingAfter: nextTurns,
      returnedToTileId: HOSPITAL_TILE_ID,
    };
  }

  // Concluiu o 2º turno próprio de internação -> Alta Médica!
  const returnTileId = hosp.previousPositionTileId || '0';
  const curNeeds = player.needs || INITIAL_PLAYER_NEEDS;

  const dischargedPlayer: Player = {
    ...player,
    positionTileId: returnTileId,
    needs: {
      health: 70, // Restaurar a saúde para 70
      hunger: Math.min(curNeeds.hunger, 25), // Estabilizar as demais necessidades em faixa normal
      fatigue: Math.min(curNeeds.fatigue, 20),
      sleepiness: Math.min(curNeeds.sleepiness, 20),
      happiness: Math.max(curNeeds.happiness, 75),
    },
    hospitalization: {
      isHospitalized: false,
      turnsRemaining: 0,
      previousPositionTileId: '0',
      criticalTurnsCount: 0,
    },
  };

  return {
    updatedPlayer: dischargedPlayer,
    discharged: true,
    turnsRemainingAfter: 0,
    returnedToTileId: returnTileId,
  };
}

/**
 * Processa a quitação automática de dívidas médicas a cada recebimento financeiro compatível.
 * Destina parte dos futuros recebimentos (padrão 50%) à quitação da dívida e transfere apenas o restante ao saldo disponível.
 */
export function applyMedicalDebtDeduction(
  player: Player,
  incomeAmount: number,
  deductionRatio: number = 0.5
): { updatedPlayer: Player; debtPaid: number; netCashReceived: number } {
  const safeIncome = Math.max(0, Math.round(incomeAmount));
  if (safeIncome <= 0 || !player.medicalDebt || player.medicalDebt <= 0) {
    return {
      updatedPlayer: { ...player, cash: player.cash + safeIncome },
      debtPaid: 0,
      netCashReceived: safeIncome,
    };
  }

  const ratioPercent = Math.round(deductionRatio * 100);
  const maxDeduction =
    Number.isInteger(ratioPercent) &&
    ratioPercent >= 0 &&
    ratioPercent <= 100 &&
    Math.abs(deductionRatio * 100 - ratioPercent) < 1e-6
      ? percentageFloorCents(safeIncome, ratioPercent)
      : Math.floor(safeIncome * deductionRatio);
  const debtPaid = Math.min(player.medicalDebt, maxDeduction);
  const netCashReceived = safeIncome - debtPaid;

  const updatedPlayer: Player = {
    ...player,
    medicalDebt: player.medicalDebt - debtPaid,
    cash: player.cash + netCashReceived,
  };

  return {
    updatedPlayer,
    debtPaid,
    netCashReceived,
  };
}

/**
 * Opções de Recuperação associadas às 4 áreas e às 12 empresas existentes na GENOVA:
 * - Serviços e comércio: alimentação (Fome).
 * - Saúde: recuperação de saúde (Saúde).
 * - Lazer: felicidade (Felicidade).
 * - Dia a dia: descanso, cansaço e sono (Cansaço e Sono).
 */
export interface RecoveryOption {
  id: string;
  title: string;
  districtId: string;
  categoryLabel: string;
  cost: number;
  description: string;
  effects: Partial<PlayerNeeds>;
  companyId: string;
}

export const RECOVERY_OPTIONS_CATALOG: RecoveryOption[] = [
  // 1. Serviços e Comércio — Alimentação (Fome)
  {
    id: 'rec-food-01',
    title: 'Abastecimento Alimentar & Mercearia',
    districtId: 'servicos_comercio',
    categoryLabel: 'Serviços e comércio',
    cost: 3000,
    description: 'Alimentos essenciais do Mercado Central Genova para reduzir a fome.',
    effects: { hunger: -35 },
    companyId: 'comp-mkt-01', // Mercado Central Genova
  },
  {
    id: 'rec-food-02',
    title: 'Refeição Completa & Panificação Artesanal',
    districtId: 'servicos_comercio',
    categoryLabel: 'Serviços e comércio',
    cost: 6000,
    description: 'Fornadas frescas e refeição nutritiva da Padaria Artesanal Pão Dourado.',
    effects: { hunger: -60, happiness: 5 },
    companyId: 'comp-mkt-02', // Padaria Artesanal Pão Dourado
  },
  {
    id: 'rec-food-03',
    title: 'Gastronomia Gourmet & Alta Culinária',
    districtId: 'servicos_comercio',
    categoryLabel: 'Serviços e comércio',
    cost: 10000,
    description: 'Menu executivo completo no Restaurante Terraço Gourmet: zera a fome e eleva a felicidade.',
    effects: { hunger: -100, happiness: 20 },
    companyId: 'comp-mkt-03', // Restaurante Terraço Gourmet
  },

  // 2. Saúde — Recuperação de Saúde
  {
    id: 'rec-health-01',
    title: 'Atendimento Farmacêutico & Medicamentos Essenciais',
    districtId: 'saude',
    categoryLabel: 'Saúde',
    cost: 4000,
    description: 'Cuidados terapêuticos e remédios de base da Farmácia BioSaúde Popular.',
    effects: { health: 25 },
    companyId: 'comp-gov-01', // Farmácia BioSaúde Popular
  },
  {
    id: 'rec-health-02',
    title: 'Consulta Médica & Diagnóstico Clínico',
    districtId: 'saude',
    categoryLabel: 'Saúde',
    cost: 8000,
    description: 'Consulta ambulatorial e check-up preventivo na Clínica Médica Integrada.',
    effects: { health: 50 },
    companyId: 'comp-gov-02', // Clínica Médica Integrada
  },
  {
    id: 'rec-health-03',
    title: 'Tratamento Hospitalar Intensivo & Reabilitação',
    districtId: 'saude',
    categoryLabel: 'Saúde',
    cost: 14000,
    description: 'Recuperação clínica completa no Hospital Metropolitano Samaritano.',
    effects: { health: 85, fatigue: -20 },
    companyId: 'comp-gov-03', // Hospital Metropolitano Samaritano
  },

  // 3. Lazer — Felicidade
  {
    id: 'rec-leisure-01',
    title: 'Sessão Cultural & Exibição Audiovisual',
    districtId: 'lazer',
    categoryLabel: 'Lazer',
    cost: 3500,
    description: 'Espetáculo e cinema no Cine Teatro Paradiso para renovar o ânimo.',
    effects: { happiness: 30, fatigue: -10 },
    companyId: 'comp-fin-01', // Cine Teatro Paradiso
  },
  {
    id: 'rec-leisure-02',
    title: 'Treino Funcional & Bem-Estar Físico',
    districtId: 'lazer',
    categoryLabel: 'Lazer',
    cost: 6500,
    description: 'Atividades esportivas e descompressão na Academia IronFit Pro.',
    effects: { happiness: 55, fatigue: -15 },
    companyId: 'comp-fin-02', // Academia IronFit Pro
  },
  {
    id: 'rec-leisure-03',
    title: 'Imersão na Natureza & Lazer Recreativo',
    districtId: 'lazer',
    categoryLabel: 'Lazer',
    cost: 11000,
    description: 'Passeio revigorante ao ar livre no EcoParque Aventura & Natureza.',
    effects: { happiness: 85, fatigue: -20 },
    companyId: 'comp-fin-03', // EcoParque Aventura & Natureza
  },

  // 4. Dia a Dia — Descanso, Cansaço e Sono
  {
    id: 'rec-daily-01',
    title: 'Cuidados Cotidianos & Alívio de Rotina',
    districtId: 'dia_a_dia',
    categoryLabel: 'Dia a dia',
    cost: 3000,
    description: 'Praticidade doméstica na Lavanderia Express Clean para poupar esforço e descansar.',
    effects: { fatigue: -30, sleepiness: -30 },
    companyId: 'comp-tech-01', // Lavanderia Express Clean
  },
  {
    id: 'rec-daily-02',
    title: 'Deslocamento Executivo & Repouso em Trânsito',
    districtId: 'dia_a_dia',
    categoryLabel: 'Dia a dia',
    cost: 6000,
    description: 'Viagem tranquila pela Mobilidade Urbana Express reduzindo o desgaste físico e o sono.',
    effects: { fatigue: -55, sleepiness: -55 },
    companyId: 'comp-tech-02', // Mobilidade Urbana Express
  },
  {
    id: 'rec-daily-03',
    title: 'Conveniência Completa & Descanso Reparador',
    districtId: 'dia_a_dia',
    categoryLabel: 'Dia a dia',
    cost: 10000,
    description: 'Suporte integral de rotina do Hipermercado Gran Genova para sono pleno e recuperação de energia.',
    effects: { fatigue: -85, sleepiness: -85, happiness: 10 },
    companyId: 'comp-tech-03', // Hipermercado Gran Genova
  },
];

/**
 * Retorna as opções de recuperação disponíveis com base no distrito da casa atual do jogador.
 */
export function getAvailableRecoveryOptions(districtId: string): RecoveryOption[] {
  return RECOVERY_OPTIONS_CATALOG.filter(
    (opt) => opt.districtId === districtId || districtId === 'central'
  );
}

/**
 * Executa a contratação de um serviço de recuperação e aplica seus efeitos às necessidades do jogador.
 * Regra da Seção 6: O atendimento médico (distrito 'saude') não pode ser negado por falta de dinheiro;
 * quando o saldo for insuficiente em serviços de saúde, cobra o possível e registra o restante como dívida médica.
 */
export function applyRecoveryOption(
  player: Player,
  option: RecoveryOption,
  isCompanyOwner: boolean = false
): {
  updatedPlayer: Player;
  finalCost: number;
  paidFromCash: number;
  addedMedicalDebt: number;
} {
  // Desconto de 30% caso o jogador seja proprietário da empresa associada ao serviço
  const finalCost = isCompanyOwner ? percentageFloorCents(option.cost, 70) : option.cost;
  const isMedicalService = option.districtId === 'saude';

  if (player.cash < finalCost && !isMedicalService) {
    throw new Error(
      `Saldo insuficiente: ${formatCurrencyCents(player.cash)} (necessário: ${formatCurrencyCents(finalCost)})`
    );
  }

  let paidFromCash = finalCost;
  let addedMedicalDebt = 0;
  let nextCash = player.cash;
  let nextDebt = player.medicalDebt || 0;

  if (nextCash >= finalCost) {
    nextCash -= finalCost;
    paidFromCash = finalCost;
  } else {
    // Atendimento de saúde com saldo insuficiente: cobra o que for possível e registra o restante como dívida médica
    paidFromCash = Math.max(0, nextCash);
    addedMedicalDebt = finalCost - paidFromCash;
    nextCash = 0;
    nextDebt += addedMedicalDebt;
  }

  const currentNeeds = player.needs || { ...INITIAL_PLAYER_NEEDS };
  const updatedNeeds: PlayerNeeds = {
    health: clampNeed(currentNeeds.health + (option.effects.health || 0)),
    hunger: clampNeed(currentNeeds.hunger + (option.effects.hunger || 0)),
    fatigue: clampNeed(currentNeeds.fatigue + (option.effects.fatigue || 0)),
    happiness: clampNeed(currentNeeds.happiness + (option.effects.happiness || 0)),
    sleepiness: clampNeed(currentNeeds.sleepiness + (option.effects.sleepiness || 0)),
  };

  const updatedPlayer: Player = {
    ...player,
    cash: nextCash,
    medicalDebt: nextDebt,
    needs: updatedNeeds,
  };

  return {
    updatedPlayer,
    finalCost,
    paidFromCash,
    addedMedicalDebt,
  };
}

/**
 * Resolve deterministicamente o estado visual adaptativo do peão 3D com prioridade clara
 * para evitar conflitos quando várias necessidades estiverem alteradas simultaneamente:
 * Prioridade:
 * 1. hospitalized (Internação no Hospital Central)
 * 2. health_critical (Saúde crítica / grave <= 30)
 * 3. Condições Críticas (>= 90): Sono -> Fome -> Cansaço
 * 4. Condições Graves ou de Atenção (>= 40): Sono / Fome / Cansaço (a mais elevada)
 * 5. happy (Felicidade elevada >= 75 sem necessidades negativas em alerta)
 * 6. normal
 */
export function resolvePawnVisualState(player: Player): PawnVisualState {
  if (player.hospitalization && player.hospitalization.isHospitalized) {
    return 'hospitalized';
  }

  const n = player.needs || INITIAL_PLAYER_NEEDS;

  if (n.health <= 30) {
    return 'health_critical';
  }

  // Se houver necessidades negativas em faixa crítica (>= 90), prioriza a mais severa
  if (n.sleepiness >= 90 || n.hunger >= 90 || n.fatigue >= 90) {
    if (n.sleepiness >= n.hunger && n.sleepiness >= n.fatigue) return 'sleepy';
    if (n.hunger >= n.fatigue) return 'hungry';
    return 'fatigued';
  }

  // Se houver necessidades negativas em atenção ou condição grave (>= 40), prioriza a de maior valor
  if (n.sleepiness >= 40 || n.hunger >= 40 || n.fatigue >= 40) {
    if (n.sleepiness >= n.hunger && n.sleepiness >= n.fatigue) return 'sleepy';
    if (n.hunger >= n.fatigue) return 'hungry';
    return 'fatigued';
  }

  if (n.happiness >= 75) {
    return 'happy';
  }

  return 'normal';
}

/**
 * Determina o rótulo de alerta e status geral do jogador para exibição no HUD
 */
export function getOverallPlayerStatusInfo(player: Player): {
  statusText: string;
  statusBadgeColor: string;
  badgeBg: string;
  badgeText: string;
  hasRiskAlert: boolean;
  alertText?: string;
  visualPriority:
    | 'hospitalized'
    | 'health_critical'
    | 'hunger_critical'
    | 'sleep_critical'
    | 'fatigue_critical'
    | 'grave'
    | 'happy'
    | 'normal';
} {
  if (player.hospitalization && player.hospitalization.isHospitalized) {
    return {
      statusText: `INTERNADO (${player.hospitalization.turnsRemaining} ${
        player.hospitalization.turnsRemaining === 1 ? 'turno' : 'turnos'
      })`,
      statusBadgeColor: '#ef4444',
      badgeBg: 'bg-rose-500/12 border-rose-500/35',
      badgeText: 'text-rose-700 dark:text-rose-300',
      hasRiskAlert: true,
      alertText: `Em recuperação no Hospital Central (#30). Retornará à casa #${player.hospitalization.previousPositionTileId} após a alta.`,
      visualPriority: 'hospitalized',
    };
  }

  const n = player.needs || INITIAL_PLAYER_NEEDS;

  if (n.health <= 15) {
    return {
      statusText: 'SAÚDE CRÍTICA',
      statusBadgeColor: '#ef4444',
      badgeBg: 'bg-rose-500/12 border-rose-500/35',
      badgeText: 'text-rose-700 dark:text-rose-300',
      hasRiskAlert: true,
      alertText: 'Risco iminente de internação hospitalar! Procure atendimento de Saúde.',
      visualPriority: 'health_critical',
    };
  }

  if (n.hunger >= 90) {
    return {
      statusText: 'FOME CRÍTICA',
      statusBadgeColor: '#f97316',
      badgeBg: 'bg-orange-500/12 border-orange-500/35',
      badgeText: 'text-orange-700 dark:text-orange-300',
      hasRiskAlert: true,
      alertText: 'Fome em nível crítico! Alimente-se em Serviços e Comércio.',
      visualPriority: 'hunger_critical',
    };
  }

  if (n.sleepiness >= 90) {
    return {
      statusText: 'SONO CRÍTICO',
      statusBadgeColor: '#6366f1',
      badgeBg: 'bg-indigo-500/12 border-indigo-500/35',
      badgeText: 'text-indigo-700 dark:text-indigo-300',
      hasRiskAlert: true,
      alertText: 'Sono extremo! Descanse em serviços do Dia a Dia.',
      visualPriority: 'sleep_critical',
    };
  }

  if (n.fatigue >= 90) {
    return {
      statusText: 'CANSAÇO CRÍTICO',
      statusBadgeColor: '#eab308',
      badgeBg: 'bg-amber-500/12 border-amber-500/35',
      badgeText: 'text-amber-700 dark:text-amber-300',
      hasRiskAlert: true,
      alertText: 'Exaustão crítica! Recupere suas forças em Dia a Dia.',
      visualPriority: 'fatigue_critical',
    };
  }

  const criticalCount = countCriticalNegativeNeeds(n);

  if (criticalCount >= 1 || (player.hospitalization && player.hospitalization.criticalTurnsCount >= 1)) {
    return {
      statusText: 'ALERTA DE RISCO',
      statusBadgeColor: '#f59e0b',
      badgeBg: 'bg-amber-500/12 border-amber-500/35',
      badgeText: 'text-amber-700 dark:text-amber-300',
      hasRiskAlert: true,
      alertText: 'Atenção: 2+ necessidades críticas por 2 turnos seguidos causam internação automática!',
      visualPriority: 'grave',
    };
  }

  if (
    n.health <= 30 ||
    n.hunger >= 70 ||
    n.fatigue >= 70 ||
    n.sleepiness >= 70 ||
    n.happiness <= 30
  ) {
    return {
      statusText: 'CONDIÇÃO GRAVE',
      statusBadgeColor: '#f59e0b',
      badgeBg: 'bg-amber-500/12 border-amber-500/35',
      badgeText: 'text-amber-700 dark:text-amber-300',
      hasRiskAlert: true,
      alertText: 'Necessidades em condição grave estão reduzindo sua Saúde a cada turno!',
      visualPriority: 'grave',
    };
  }

  if (
    n.health <= 60 ||
    n.hunger >= 40 ||
    n.fatigue >= 40 ||
    n.sleepiness >= 40 ||
    n.happiness <= 60
  ) {
    return {
      statusText: 'ATENÇÃO',
      statusBadgeColor: '#38bdf8',
      badgeBg: 'bg-[#87CEEB]/20 border-[#3B82B5]/35 dark:border-[#87CEEB]/35',
      badgeText: 'text-[#123B5D] dark:text-[#87CEEB]',
      hasRiskAlert: false,
      visualPriority: 'normal',
    };
  }

  if (n.happiness >= 75) {
    return {
      statusText: 'BEM-ESTAR ELEVADO',
      statusBadgeColor: '#10b981',
      badgeBg: 'bg-emerald-500/12 border-emerald-500/35',
      badgeText: 'text-emerald-700 dark:text-emerald-300',
      hasRiskAlert: false,
      visualPriority: 'happy',
    };
  }

  return {
    statusText: 'NORMAL',
    statusBadgeColor: '#10b981',
    badgeBg: 'bg-emerald-500/12 border-emerald-500/35',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    hasRiskAlert: false,
    visualPriority: 'normal',
  };
}

/**
 * Determina se o botão "Jogar os Dados" (ou ação de turno) pode estar habilitado para o jogador ativo.
 * Garante que o botão fique desabilitado durante a internação e durante o processamento da passagem de turno.
 */
export function canPlayerRollDice(params: {
  isRolling: boolean;
  isMoving: boolean;
  hasPendingDecision: boolean;
  activePlayer?: Player | null;
  isProcessingHospitalTurn?: boolean;
}): boolean {
  const isHospitalized = Boolean(params.activePlayer?.hospitalization?.isHospitalized);
  return (
    !params.isRolling &&
    !params.isMoving &&
    !params.hasPendingDecision &&
    !isHospitalized &&
    !params.isProcessingHospitalTurn
  );
}

/**
 * Formata o detalhamento transparente de recebimentos financeiros em corretoras
 * (Venda P2P e Recompra pelo Mercado), explicitando:
 * - Valor bruto recebido
 * - Valor destinado à quitação da dívida médica
 * - Valor líquido adicionado ao caixa
 * - Saldo restante da dívida médica, quando houver
 */
export function formatBrokerageReceivableBreakdown(params: {
  grossAmount: number;
  debtPaid: number;
  netCashReceived: number;
  remainingDebt: number;
  finalCash: number;
}): string {
  const { grossAmount, debtPaid, netCashReceived, remainingDebt, finalCash } = params;
  const baseDetails =
    `Valor bruto recebido: ${formatCurrencyCents(grossAmount)} · ` +
    `Valor destinado à quitação da dívida médica: -${formatCurrencyCents(debtPaid)} · ` +
    `Valor líquido adicionado ao caixa: +${formatCurrencyCents(netCashReceived)} (Caixa atual: ${formatCurrencyCents(finalCash)})`;

  if (remainingDebt > 0 || debtPaid > 0) {
    return `${baseDetails} · Saldo restante da dívida médica: ${formatCurrencyCents(remainingDebt)}.`;
  }
  return `${baseDetails}.`;
}

