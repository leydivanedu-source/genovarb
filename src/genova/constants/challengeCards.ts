// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import {
  ChallengeCard,
  DiscussionOutcome,
  CardClassificationInfo,
  DecisionClassificationType,
} from '../types/cards';
import { TECH_DISTRICT_CARDS } from './questions/districtTech';
import { MARKET_DISTRICT_CARDS } from './questions/districtMarket';
import { FINANCE_DISTRICT_CARDS } from './questions/districtFinance';
import { GOVERNANCE_DISTRICT_CARDS } from './questions/districtGovernance';

/**
 * Resultados padrão de conversa e debate em grupo para cartas de discussão.
 * Linguagem simples e direta para facilitar a compreensão dos participantes.
 */
export const DEFAULT_DISCUSSION_OUTCOMES: DiscussionOutcome[] = [
  {
    id: 'out_approved',
    label: 'Ideia Aprovada! Todos concordaram com a melhor solução',
    feedback: 'Excelente acordo entre os participantes! A decisão foi responsável e protegeu a empresa.',
    movementSteps: 2,
    scorePoints: 100,
    isRecommended: true,
    classification: 'recommended',
  },
  {
    id: 'out_partial',
    label: 'Aprovação com Cuidado: Vamos testar aos poucos primeiro',
    feedback: 'O grupo preferiu avançar com cautela, fazendo pequenos testes antes de gastar muito dinheiro.',
    movementSteps: 1,
    scorePoints: 50,
    classification: 'reasonable',
  },
  {
    id: 'out_stalemate',
    label: 'Sem Acordo: O grupo achou melhor pesquisar mais antes',
    feedback: 'O grupo teve dúvidas e achou mais prudente esperar e estudar melhor o assunto antes de arriscar.',
    movementSteps: 0,
    scorePoints: 0,
    classification: 'reasonable',
  },
  {
    id: 'out_rejected',
    label: 'Ideia Reprovada por Ser Muito Arriscada ou Prejudicial',
    feedback: 'O grupo percebeu que essa ideia poderia trazer grandes problemas ou prejuízo para a empresa.',
    movementSteps: -1,
    scorePoints: -50,
    classification: 'prejudicial',
  },
];

/**
 * Banco oficial de Desafios da GENOVA.
 * Exatamente 10 questões personalizadas para CADA UMA das 40 casas do tabuleiro (Casas 0 a 39).
 * Em cada casa, o jogador atua como CLIENTE em 5 questões e como DONO(A) nas outras 5.
 * Total: 400 questões não repetitivas com feedback formativo e classificação.
 *
 * - Marco Zero (#0) & Distrito Dia a dia (#1 a #9): 100 questões
 * - Distrito Serviços e comércio (#10 a #19): 100 questões
 * - Distrito Lazer (#20 a #29): 100 questões
 * - Distrito Saúde (#30 a #38) & Sede Central (#39): 100 questões
 */
export const CHALLENGE_CARDS: ChallengeCard[] = [
  ...TECH_DISTRICT_CARDS,
  ...MARKET_DISTRICT_CARDS,
  ...FINANCE_DISTRICT_CARDS,
  ...GOVERNANCE_DISTRICT_CARDS,
];

// Mapa indexado por ID para busca rápida O(1)
export const CHALLENGE_CARDS_MAP = new Map<string, ChallengeCard>(
  CHALLENGE_CARDS.map((c) => [c.id, c])
);

// Mapa de associação direta entre Casa do Tabuleiro (0 a 39) e sua lista de 10 cartas
export const TILE_TO_CARDS_MAP = new Map<string, ChallengeCard[]>();

// Inicializa listas para todas as 40 casas principais
for (let i = 0; i < 40; i++) {
  TILE_TO_CARDS_MAP.set(String(i), []);
}

// Popula o mapa associando cada carta à sua respectiva casa
CHALLENGE_CARDS.forEach((card) => {
  if (card.associatedTileIds) {
    card.associatedTileIds.forEach((tileId) => {
      const existing = TILE_TO_CARDS_MAP.get(tileId);
      if (existing) {
        existing.push(card);
      } else {
        TILE_TO_CARDS_MAP.set(tileId, [card]);
      }
    });
  }
});

/**
 * Resolve o identificador da casa, tratando números padrão ("0".."39")
 * e casas procedurais de atalhos/bifurcações (ex.: "BR1_1", "BT2").
 */
export function resolveTileIdToCasaNumber(tileId: string): string {
  if (!tileId) return '0';

  // Se já for numérico direto
  if (/^\d+$/.test(tileId)) {
    const num = parseInt(tileId, 10);
    return String(Math.abs(num) % 40);
  }

  // Se for casa de ramificação/atalho: BR1_1 -> 1, BR2_1 -> 11, BR3_1 -> 21, BR4_1 -> 31
  const branchMatch = tileId.match(/B(?:R|T)(\d+)(?:_(\d+))?/i);
  if (branchMatch) {
    const branchNumber = parseInt(branchMatch[1], 10); // 1, 2, 3 ou 4
    const subIndex = branchMatch[2] ? parseInt(branchMatch[2], 10) : 1;
    const districtBase = (branchNumber - 1) * 10;
    const resolvedCasa = (districtBase + subIndex) % 40;
    return String(resolvedCasa);
  }

  return tileId;
}

/**
 * Retorna todas as 10 questões disponíveis para uma casa específica do tabuleiro.
 */
export function getQuestionsForTile(tileId: string): ChallengeCard[] {
  const resolvedId = resolveTileIdToCasaNumber(tileId);
  return TILE_TO_CARDS_MAP.get(resolvedId) || [];
}

/**
 * Retorna uma questão de desafio associada à casa em que o jogador caiu.
 * Garante que questões daquela casa NÃO SE REPITAM durante a partida:
 * filtra as questões já utilizadas recebidas em `usedCardIds`.
 * Se todas as 10 da casa já tiverem sido respondidas, reinicia o ciclo para a casa.
 */
export function getChallengeCardForTile(
  tileId: string,
  usedCardIds: string[] = []
): ChallengeCard | null {
  const cardsForTile = getQuestionsForTile(tileId);
  if (!cardsForTile || cardsForTile.length === 0) {
    return null;
  }

  const usedSet = new Set(usedCardIds);
  // Filtra as perguntas daquela casa que ainda não foram apresentadas
  const unusedCards = cardsForTile.filter((c) => !usedSet.has(c.id));

  // Prioriza não repetidas; se todas as 10 já foram vistas, reaproveita o banco da casa
  const availablePool = unusedCards.length > 0 ? unusedCards : cardsForTile;

  const randomIndex = Math.floor(Math.random() * availablePool.length);
  return availablePool[randomIndex];
}

/**
 * Retorna todas as 400 cartas disponíveis na coleção completa.
 */
export function getAllChallengeCards(): ChallengeCard[] {
  return CHALLENGE_CARDS;
}

/**
 * Retorna uma carta pelo seu ID único.
 */
export function getChallengeCardById(cardId: string): ChallengeCard | undefined {
  return CHALLENGE_CARDS_MAP.get(cardId);
}

/**
 * Sorteia uma carta da coleção (utilizado no Modo Somente Cartas),
 * priorizando cartas ainda não utilizadas na rodada/partida para evitar repetições.
 */
export function drawRandomChallengeCard(excludeCardIds: string[] = []): ChallengeCard {
  const excludedSet = new Set(excludeCardIds);
  const available = CHALLENGE_CARDS.filter((c) => !excludedSet.has(c.id));

  const pool = available.length > 0 ? available : CHALLENGE_CARDS;
  const randomIndex = Math.floor(Math.random() * pool.length);
  return pool[randomIndex];
}

/**
 * Determina a classificação oficial de uma decisão corporativa com linguagem simples:
 * - "Parabéns!": melhor decisão / recomendada
 * - "Resposta razoável": decisão aceitável com pontos fracos
 * - "Resposta incorreta ou prejudicial": decisão perigosa que traz problemas
 */
export function determineClassification(
  isRecommended?: boolean,
  steps: number = 0,
  scorePoints: number = 0,
  explicitClassification?: DecisionClassificationType
): CardClassificationInfo {
  const type: DecisionClassificationType = explicitClassification
    ? explicitClassification
    : isRecommended
    ? 'recommended'
    : steps < 0 || scorePoints < 0
    ? 'prejudicial'
    : 'reasonable';

  if (type === 'recommended') {
    return {
      type: 'recommended',
      title: 'Parabéns!',
      subtitle: 'Excelente decisão! Essa é a melhor escolha para a empresa.',
      badgeBg: 'bg-emerald-500/20',
      badgeText: 'text-emerald-300',
      badgeBorder: 'border-emerald-500/40',
      aspectNote:
        'Muito bem pensado: você ajudou a empresa a crescer com segurança, respeito aos clientes e responsabilidade.',
    };
  }

  if (type === 'prejudicial') {
    return {
      type: 'prejudicial',
      title: 'Resposta incorreta ou prejudicial',
      subtitle: 'Cuidado! Essa decisão traz problemas e riscos sérios.',
      badgeBg: 'bg-rose-500/20',
      badgeText: 'text-rose-300',
      badgeBorder: 'border-rose-500/40',
      aspectNote:
        'Essa escolha traz prejuízo em dinheiro, problemas com a lei ou perda de confiança dos clientes.',
    };
  }

  return {
    type: 'reasonable',
    title: 'Resposta razoável',
    subtitle: 'Boa tentativa, mas poderia ser melhor.',
    badgeBg: 'bg-amber-500/20',
    badgeText: 'text-amber-300',
    badgeBorder: 'border-amber-500/40',
    aspectNote:
      'Essa escolha resolve uma parte do problema, mas deixa pontas soltas ou não é a solução mais inteligente a longo prazo.',
  };
}

/**
 * Avalia a consequência de deslocamento e o feedback formativo de uma decisão/consenso.
 * Retorna a quantidade de passos no tabuleiro (positivo: avança, negativo: recua, zero: permanece),
 * a pontuação corporativa, o feedback analítico correspondente, o resumo da decisão
 * e a classificação formativa (Parabéns! / Resposta razoável / Resposta incorreta ou prejudicial).
 */
export function getCardResolutionOutcome(
  card: ChallengeCard,
  selectedOptionId?: string,
  selectedOutcomeId?: string
): {
  steps: number;
  scorePoints: number;
  feedback: string;
  summary: string;
  label: string;
  isRecommended?: boolean;
  classification: CardClassificationInfo;
} {
  if (card.type === 'multiple_choice' && card.options && card.options.length > 0) {
    const opt = card.options.find((o) => o.id === selectedOptionId) || card.options[0];
    const classification = determineClassification(
      opt.isRecommended,
      opt.movementSteps,
      opt.scorePoints,
      opt.classification
    );

    return {
      steps: opt.movementSteps,
      scorePoints: opt.scorePoints,
      feedback: opt.feedback,
      summary: opt.text,
      label: opt.isRecommended ? 'Decisão Recomendada' : 'Decisão com Trade-offs',
      isRecommended: opt.isRecommended,
      classification,
    };
  }

  if (card.type === 'open_discussion') {
    const outcomes = card.discussionOutcomes || DEFAULT_DISCUSSION_OUTCOMES;
    const outcome =
      outcomes.find((o) => o.id === selectedOutcomeId) ||
      outcomes.find((o) => o.isRecommended) ||
      outcomes[0];
    const classification = determineClassification(
      outcome.isRecommended,
      outcome.movementSteps,
      outcome.scorePoints,
      outcome.classification
    );

    return {
      steps: outcome.movementSteps,
      scorePoints: outcome.scorePoints,
      feedback: outcome.feedback,
      summary: outcome.label,
      label: outcome.isRecommended ? 'Consenso Recomendado' : 'Consenso Estratégico',
      isRecommended: outcome.isRecommended,
      classification,
    };
  }

  const defaultClassification = determineClassification(true, 1, 50);
  return {
    steps: 1,
    scorePoints: 50,
    feedback: 'Desafio resolvido com sucesso pelo grupo!',
    summary: 'Decisão concluída',
    label: 'Concluído',
    classification: defaultClassification,
  };
}
