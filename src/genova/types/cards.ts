import { DistrictId } from './game';

export type GameMode = 'board_and_cards' | 'cards_only';

export type ChallengeCategory =
  | 'entrepreneurship'
  | 'management'
  | 'innovation'
  | 'risk_finance'
  | 'negotiation'
  | 'strategy'
  | 'ethics';

export type DecisionClassificationType =
  | 'recommended' // Parabéns!
  | 'reasonable' // Resposta razoável
  | 'prejudicial'; // Resposta incorreta ou prejudicial

export interface CardClassificationInfo {
  type: DecisionClassificationType;
  title: 'Parabéns!' | 'Resposta razoável' | 'Resposta incorreta ou prejudicial';
  subtitle: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  aspectNote: string;
}

export interface ChallengeCardOption {
  id: string;
  text: string;
  feedback: string;
  isRecommended?: boolean;
  classification?: DecisionClassificationType;
  /**
   * Consequência de deslocamento no tabuleiro (Modo Somente Cartas):
   * Oculta antes da resposta do jogador.
   * > 0: avança o peão N casas (+1, +2, +3)
   * < 0: recua o peão N casas (-1, -2)
   * === 0: permanece na mesma casa
   */
  movementSteps: number;
  /**
   * Consequência de pontuação corporativa (Modo Tabuleiro + Cartas):
   * Oculta antes da resposta do jogador.
   * > 0: bonificação de pontuação (+100, +50, etc.)
   * < 0: penalidade de pontuação (-50, -100, etc.)
   * === 0: pontuação neutra (0 pts)
   */
  scorePoints: number;
}

export interface DiscussionOutcome {
  id: string;
  label: string;
  feedback: string;
  classification?: DecisionClassificationType;
  /**
   * Consequência de deslocamento no tabuleiro (Modo Somente Cartas):
   * Oculta antes da resposta do jogador.
   * > 0: avança (+1, +2, +3)
   * < 0: recua (-1, -2)
   * === 0: permanece na mesma casa
   */
  movementSteps: number;
  /**
   * Consequência de pontuação corporativa (Modo Tabuleiro + Cartas):
   * Oculta antes da resposta do jogador.
   */
  scorePoints: number;
  isRecommended?: boolean;
}

export type ChallengeCardType = 'multiple_choice' | 'open_discussion';

export interface ChallengeCard {
  id: string;
  title: string;
  category: ChallengeCategory;
  categoryName: string;
  categoryColor: string;
  scenario: string; // Contexto corporativo ou situação empresarial
  challengeText: string; // Pergunta ou dilema prático
  type: ChallengeCardType;
  options?: ChallengeCardOption[]; // Para cartas de múltipla escolha
  discussionGuide?: string[]; // Tópicos para reflexão/debate em grupo
  discussionOutcomes?: DiscussionOutcome[]; // Para cartas de debate aberto: alternativas explícitas de consenso/avaliação
  explanation: string; // Conclusão executiva e aprendizado de negócio
  associatedTileIds?: string[]; // IDs das casas do tabuleiro que ativam esta carta
  districtId?: DistrictId;
  userRole?: 'cliente' | 'dono'; // Perspectiva do jogador na situação (5 cliente + 5 dono por casa)
  difficulty?: 'intro' | 'intermediate' | 'advanced';
}

export interface CardResolutionRecord {
  id: string;
  cardId: string;
  cardTitle: string;
  categoryName: string;
  categoryColor: string;
  turnNumber: number;
  playerId: number;
  playerName: string;
  playerColorHex: string;
  selectedOptionId?: string;
  selectedOptionText?: string;
  movementSteps?: number;
  scorePoints?: number;
  consequenceFeedback?: string;
  resolutionNote?: string;
  classificationType?: DecisionClassificationType;
  classificationTitle?: string;
  timestamp: string;
}

export interface PendingCardResolutionState {
  card: ChallengeCard;
  playerId: number;
  triggerTileId?: string;
  triggerTileName?: string;
  gameMode: GameMode;
  isMinimized?: boolean;
}

export interface PendingCardResultState {
  card: ChallengeCard;
  playerId: number;
  playerName: string;
  playerColorHex: string;
  gameMode: GameMode;
  selectedOptionText: string;
  classification: CardClassificationInfo;
  feedback: string;
  explanation: string;
  // Consequências aplicadas de acordo com o modo
  scorePoints?: number; // Modo Tabuleiro + Cartas
  movementSteps?: number; // Modo Somente Cartas
  fromTileId?: string;
  fromTileName?: string;
  toTileId?: string;
  toTileName?: string;
  isMinimized?: boolean;
}

