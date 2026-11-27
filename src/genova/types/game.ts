export type PlayerColor = {
  id: string;
  name: string;
  hex: string;
  tailwindBg: string;
  tailwindText: string;
  tailwindBorder: string;
  glow: string;
};

export interface PlayerNeeds {
  health: number; // 0 a 100 (inicial 100)
  hunger: number; // 0 a 100 (inicial 0) - Fome
  fatigue: number; // 0 a 100 (inicial 0) - Cansaço
  happiness: number; // 0 a 100 (inicial 100) - Felicidade
  sleepiness: number; // 0 a 100 (inicial 0) - Sono
}

export interface HospitalizationState {
  isHospitalized: boolean;
  turnsRemaining: number;
  previousPositionTileId: string;
  criticalTurnsCount: number;
}

export interface Player {
  id: number;
  name: string;
  color: PlayerColor;
  positionTileId: string; // ID da casa atual no grafo
  lapsCompleted: number;
  totalRolls: number;
  score: number; // Pontuação corporativa acumulada via cartas (Modo Tabuleiro + Cartas)
  cash: number; // Capital monetário (§) - GENOVA v1.2.1
  needs: PlayerNeeds; // GENOVA v1.3.0 - Indicadores de Necessidade e Saúde
  hospitalization: HospitalizationState; // GENOVA v1.3.0 - Estado de Internação
  medicalDebt: number; // GENOVA v1.3.0 - Dívida Médica (§)
  inventory?: Record<string, number>; // Fase 2B - Inventário pessoal ilimitado, sem validade nem transferência
  lapBacktrackDebt?: number; // Fase 2B - Débito de retrocesso (#0 -> #39) para impedir volta artificial
}

export type TileCategory = 'start' | 'tech' | 'strategy' | 'operations' | 'governance' | 'corner' | 'shortcut';

export type DistrictId =
  | 'dia_a_dia'
  | 'servicos_comercio'
  | 'lazer'
  | 'saude'
  | 'central'
  | 'tech'
  | 'market'
  | 'finance'
  | 'governance';

export interface BoardTile {
  id: string;
  index: number;
  name: string;
  shortName: string;
  category: TileCategory;
  districtId: DistrictId;
  districtName: string;
  description: string;
  side: 'bottom' | 'right' | 'top' | 'left' | 'branch_tech' | 'branch_bridge' | 'branch';
  // Posições no espaço tridimensional
  x: number;
  z: number;
  y?: number;
  isCorner: boolean;
  isFork: boolean;
  accentColor: string;
  // Arestas direcionadas de saída (Grafo Direcionado com Ciclos)
  nextTileIds: string[];
}

export interface BranchInfo {
  id: string;
  name: string;
  originTileId: string;
  confluenceTileId: string;
  tileCount: number;
  tileIds: string[];
  themeColor: string;
}

export interface BoardGenerationResult {
  tiles: BoardTile[];
  branches: BranchInfo[];
  forkCount: number;
  totalAlternativeTiles: number;
  seed: number;
  isFallback: boolean;
  requestedForkCount?: number;
  generationFailed?: boolean;
}

export interface ForkOption {
  targetTileId: string;
  label: string;
  description: string;
  branchType: 'main' | 'shortcut';
  badgeColor: string;
}

export interface ForkDecisionState {
  playerId: number;
  currentTileId: string;
  forkTitle: string;
  options: ForkOption[];
  remainingSteps: number;
  isTurnStart: boolean; // true se começou o turno já na bifurcação
}

export interface DiceResult {
  die1: number;
  die2: number;
  total: number;
  timestamp: number;
}

export type GameMode = 'board_and_cards' | 'cards_only';

export interface GameHistoryLog {
  id: string;
  turnNumber: number;
  playerId: number;
  playerName: string;
  playerColorHex: string;
  diceRoll?: [number, number];
  fromTileId?: string;
  toTileId?: string;
  fromTileName?: string;
  toTileName?: string;
  routeTaken?: string;
  lapsDelta?: number;
  challengeCardId?: string;
  challengeCardTitle?: string;
  challengeDecision?: string;
  movementSteps?: number;
  scoreDelta?: number;
  consequenceFeedback?: string;
  gameMode?: GameMode;
  timestamp: string;
}

export type CameraViewMode = 'isometric' | 'topdown' | 'follow';

export type GameStatus = 'setup' | 'playing' | 'ended';
