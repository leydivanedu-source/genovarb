// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  BoardGenerationResult,
  CameraViewMode,
  DiceResult,
  ForkDecisionState,
  ForkOption,
  GameHistoryLog,
  GameStatus,
  Player,
} from './types/game';
import {
  GameMode,
  PendingCardResolutionState,
  ChallengeCard,
  PendingCardResultState,
} from './types/cards';
import { validateBoardGraph } from './constants/boardData';
import { generateProceduralBoard, getPreviousTileId } from './utils/boardGenerator';
import {
  getChallengeCardForTile,
  drawRandomChallengeCard,
  getCardResolutionOutcome,
} from './constants/challengeCards';
import {
  createInitialCompanyOwnership,
  resolveCompanyPlacements,
  getCompanyForTile,
  COMPANIES_MAP,
} from './constants/companies';
import {
  isBrokerageTile,
  BROKERAGE_TILE_IDS,
} from './constants/brokerages';
import {
  CompanyDefinition,
  CompanyOwnershipState,
  CompanyPlacementsState,
  PendingCompanyResaleOffer,
} from './types/company';
import { CompaniesOperationalStateMap, EconomyPlayerState } from './types/economy';
import {
  createInitialCompaniesOperationalState,
  createInitialCompanyOperationalState,
  recordStartBacktrackDebt,
  processOfficialLapCrossing,
  transferCompanyBetweenPlayers,
  buybackCompanyByBank,
} from './constants/companyEconomy';
import { UNAPPROVED_EMPTY_ECONOMY_PARAMS } from './constants/economyPlaceholders';
import { Board3D, Board3DHandle, Board3DZoomState } from './components/Board3D';
import { BoardErrorBoundary } from './components/BoardErrorBoundary';
import { StartScreen } from './components/StartScreen';
import { GameHUD } from './components/GameHUD';
import { ForkChoiceModal } from './components/ForkChoiceModal';
import { ChallengeCardModal } from './components/ChallengeCardModal';
import { CardResultModal } from './components/CardResultModal';
import { RulesModal } from './components/RulesModal';
import { ChangelogModal } from './components/ChangelogModal';
import { ResetConfirmModal } from './components/ResetConfirmModal';
import { CompanyPurchaseModal } from './components/CompanyPurchaseModal';
import { CompanyMarketModal } from './components/CompanyMarketModal';
import { BrokerageModal } from './components/BrokerageModal';
import { OpeningVideoSplash } from './components/OpeningVideoSplash';
import {
  evaluateCompanyAcquisitionStatus,
  calculateNetWorth,
  isCompanySeasonallyAvailable,
  MARKET_EVENTS_CONFIG,
  computeLapAndSeasonTransition,
} from './constants/companyRequirements';
import {
  INITIAL_PLAYER_NEEDS,
  INITIAL_HOSPITALIZATION_STATE,
  HOSPITALIZATION_BASE_COST,
  processEndTurnNeedsUpdate,
  processHospitalRecoveryTurn,
  applyRecoveryOption,
  formatBrokerageReceivableBreakdown,
  RecoveryOption,
} from './constants/needs';
import { NeedsRecoveryModal } from './components/NeedsRecoveryModal';
import { clearLocalGameSave, hasLocalGameSave, loadLocalGame, saveLocalGame } from './utils/localGameSave';
import { useOnlineRoom } from './multiplayer/useOnlineRoom';
import { OnlineRoomModal } from './multiplayer/OnlineRoomModal';
import { assignSeats, reassignDepartedSeats } from './multiplayer/seats';
import { sounds } from './audio/soundEffects';
import { getStoredThemePreference, applyThemePreference } from './utils/uiPreferences';
import { INITIAL_PLAYER_CASH_CENTS, formatCurrencyCents } from './utils/currency';

function toEconomyPlayerState(player: Player): EconomyPlayerState {
  return {
    id: player.id,
    name: player.name,
    positionTileId: player.positionTileId || '0',
    cashCents: player.cash,
    medicalDebtCents: player.medicalDebt,
    score: player.score,
    lapsCompleted: player.lapsCompleted,
    lapBacktrackDebt: player.lapBacktrackDebt ?? 0,
    needs: { ...player.needs },
    inventory: { ...(player.inventory || {}) },
  };
}

// Estado serializável compartilhado entre os aparelhos. Preferências de câmera,
// som e abertura continuam locais; as decisões e o tabuleiro são da partida.
type OnlineGameSnapshot = {
  gameStatus: GameStatus;
  gameMode: GameMode;
  players: Player[];
  activePlayerIndex: number;
  currentTurn: number;
  diceResult: DiceResult | null;
  isRolling: boolean;
  isMoving: boolean;
  movementStatusText: string;
  pendingForkDecision: ForkDecisionState | null;
  activeChallengeCard: PendingCardResolutionState | null;
  pendingCardResult: PendingCardResultState | null;
  historyLogs: GameHistoryLog[];
  pendingCompanyPurchase: {
    company: CompanyDefinition;
    player: Player;
    tileId: string;
  } | null;
  isCompanyMarketOpen: boolean;
  isBrokerageOpen: boolean;
  activeBrokerageTileId: string;
  pendingResaleOffers: PendingCompanyResaleOffer[];
  isNeedsRecoveryOpen: boolean;
  currentSeason: number;
  seasonLapsCompleted: Record<number, number>;
  activatedMarketEvents: string[];
  selectedForkCount: number;
  boardResult: BoardGenerationResult;
  companyOwnership: CompanyOwnershipState;
  companyPlacements: CompanyPlacementsState;
  companyOperations: CompaniesOperationalStateMap;
  usedChallengeCardIds: string[];
  seatOwners: Record<number, string>;
};

export default function App() {
  const [gameStatus, setGameStatus] = useState<GameStatus>('setup');
  const [gameMode, setGameMode] = useState<GameMode>('board_and_cards');

  // Sincroniza o tema configurado (Claro, Escuro ou Automático) em todas as telas
  useEffect(() => {
    const syncTheme = () => {
      applyThemePreference(getStoredThemePreference());
    };
    syncTheme();

    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', syncTheme);
    return () => mediaQuery.removeEventListener('change', syncTheme);
  }, [gameStatus]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(0);
  const [currentTurn, setCurrentTurn] = useState<number>(1);
  const [diceResult, setDiceResult] = useState<DiceResult | null>(null);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [isMoving, setIsMoving] = useState<boolean>(false);
  const [movementStatusText, setMovementStatusText] = useState<string>('');
  const [pendingForkDecision, setPendingForkDecision] = useState<ForkDecisionState | null>(null);
  const [activeChallengeCard, setActiveChallengeCard] = useState<PendingCardResolutionState | null>(null);
  const [pendingCardResult, setPendingCardResult] = useState<PendingCardResultState | null>(null);
  const [cameraView, setCameraView] = useState<CameraViewMode>('isometric');
  const [cameraPresetTick, setCameraPresetTick] = useState<number>(0);
  const [zoomState, setZoomState] = useState<Board3DZoomState>({ canZoomIn: true, canZoomOut: true });
  const board3DRef = useRef<Board3DHandle | null>(null);
  const [historyLogs, setHistoryLogs] = useState<GameHistoryLog[]>([]);

  const handleChangeCamera = useCallback((view: CameraViewMode) => {
    setCameraView(view);
    setCameraPresetTick((prev) => prev + 1);
  }, []);

  const handleZoomIn = useCallback(() => {
    board3DRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    board3DRef.current?.zoomOut();
  }, []);

  // Modal de Mercado Corporativo e Oferta de Compra de Empresas (GENOVA v1.2.2)
  const [isCompanyMarketOpen, setIsCompanyMarketOpen] = useState<boolean>(false);
  const [pendingCompanyPurchase, setPendingCompanyPurchase] = useState<{
    company: CompanyDefinition;
    player: Player;
    tileId: string;
  } | null>(null);
  const companyPurchaseResolverRef = useRef<(() => void) | null>(null);

  // Sistema de Corretoras, Revenda P2P e Recompra pelo Mercado (GENOVA v1.2.3)
  const [isBrokerageOpen, setIsBrokerageOpen] = useState<boolean>(false);
  const [activeBrokerageTileId, setActiveBrokerageTileId] = useState<string>('7');
  const brokerageResolverRef = useRef<(() => void) | null>(null);
  const [pendingResaleOffers, setPendingResaleOffers] = useState<PendingCompanyResaleOffer[]>([]);

  // Sistema de Necessidades, Saúde e Internação (GENOVA v1.3.0)
  const [isNeedsRecoveryOpen, setIsNeedsRecoveryOpen] = useState<boolean>(false);

  // Sistema de Temporadas e Eventos de Mercado Determinísticos (GENOVA v1.2.4)
  const [currentSeason, setCurrentSeason] = useState<number>(1);
  const [seasonLapsCompleted, setSeasonLapsCompleted] = useState<Record<number, number>>({});
  const [activatedMarketEvents, setActivatedMarketEvents] = useState<string[]>([]);

  const currentSeasonRef = useRef<number>(currentSeason);
  currentSeasonRef.current = currentSeason;

  const seasonLapsRef = useRef<Record<number, number>>(seasonLapsCompleted);
  seasonLapsRef.current = seasonLapsCompleted;

  const activatedEventsRef = useRef<string[]>(activatedMarketEvents);
  activatedEventsRef.current = activatedMarketEvents;

  const [selectedForkCount, setSelectedForkCount] = useState<number>(2);
  const [generationFailureState, setGenerationFailureState] = useState<{
    requestedForkCount: number;
    initialPlayers: Player[];
    mode: GameMode;
  } | null>(null);

  // Tabuleiro ativo gerado proceduralmente com integridade e fallback garantidos (v1.2.1: 40 casas)
  const [boardResult, setBoardResult] = useState<BoardGenerationResult>(() =>
    generateProceduralBoard(undefined, 2)
  );
  const boardTiles = boardResult.tiles;

  // Estado da Fundação Econômica (GENOVA v1.2.1): Propriedades e Alocação Determinística
  const [companyOwnership, setCompanyOwnership] = useState<CompanyOwnershipState>(() =>
    createInitialCompanyOwnership()
  );
  const [companyPlacements, setCompanyPlacements] = useState<CompanyPlacementsState>(() =>
    resolveCompanyPlacements(boardResult.tiles, boardResult.seed)
  );
  // Estado operacional em centavos por empresa (Fase 2B — Blocos A e A.2)
  const [companyOperations, setCompanyOperations] = useState<CompaniesOperationalStateMap>(() =>
    createInitialCompaniesOperationalState()
  );
  const companyOperationsRef = useRef<CompaniesOperationalStateMap>(companyOperations);
  companyOperationsRef.current = companyOperations;
  const boardTilesMap = useMemo(
    () => new Map(boardTiles.map((tile) => [tile.id, tile])),
    [boardTiles]
  );

  // Helper para recuperar nós do tabuleiro ativo
  const getTile = useCallback(
    (id: string) => boardTilesMap.get(id) || boardTiles[0],
    [boardTilesMap, boardTiles]
  );

  // Modais de suporte
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState<boolean>(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState<boolean>(false);
  const [isPlayingOpeningVideo, setIsPlayingOpeningVideo] = useState<boolean>(true);

  // Registro de questões já apresentadas para evitar repetição por casa
  const [usedChallengeCardIds, setUsedChallengeCardIds] = useState<string[]>([]);

  // Multiplayer online por código de sala: cada jogador é controlado por um aparelho
  const onlineRoom = useOnlineRoom();
  const isOnline = onlineRoom.status === 'connected';
  const [isOnlineModalOpen, setIsOnlineModalOpen] = useState<boolean>(false);
  const [seatOwners, setSeatOwners] = useState<Record<number, string>>({});
  const onlineActivePlayerId = players[activePlayerIndex]?.id;
  const isLocalController = !isOnline
    ? true
    : gameStatus === 'playing'
      ? (onlineActivePlayerId !== undefined
          ? (seatOwners[onlineActivePlayerId] ?? onlineRoom.members[0]?.deviceId) === onlineRoom.deviceId
          : onlineRoom.role === 'host')
      : onlineRoom.role === 'host';
  const isLocalControllerRef = useRef<boolean>(isLocalController);
  isLocalControllerRef.current = isLocalController;
  // Impede que aplicar um estado recebido o envie de volta indefinidamente.
  const suppressOnlineSendRef = useRef<boolean>(false);

  // Lock refs para controle estrito de fluxo assíncrono e limpeza de timer de internação
  const actionLockRef = useRef<boolean>(false);
  const hospitalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forkResolverRef = useRef<((chosenTileId: string) => void) | null>(null);
  const cardResolverRef = useRef<
    ((selectedOptionId?: string, note?: string, selectedOutcomeId?: string) => void) | null
  >(null);
  const cardResultContinueResolverRef = useRef<(() => void) | null>(null);

  const clearHospitalTimer = useCallback(() => {
    if (hospitalTimerRef.current !== null) {
      clearTimeout(hospitalTimerRef.current);
      hospitalTimerRef.current = null;
    }
  }, []);

  // Validação formal do grafo na inicialização do sistema
  useEffect(() => {
    const graphValidation = validateBoardGraph(boardTiles);
    if (!graphValidation.valid) {
      console.error('Inconsistência na validação do grafo:', graphValidation.errors);
    } else {
      console.log(
        `[GENOVA v1.1.0.1] Grafo do tabuleiro validado com sucesso: ${graphValidation.nodeCount} casas e ${graphValidation.edgeCount} arestas direcionadas. ` +
          `(Bifurcações: ${boardResult.forkCount}, Casas alternativas: ${boardResult.totalAlternativeTiles}, Semente: ${boardResult.seed})`
      );
    }
  }, [boardTiles, boardResult]);

  // Helper para construir as opções da bifurcação com rótulos e descrições claras para qualquer ramificação
  const buildForkOptions = useCallback(
    (currentTileId: string): ForkOption[] => {
      const tile = getTile(currentTileId);
      return tile.nextTileIds.map((nextId) => {
        const targetTile = getTile(nextId);
        const isShortcut =
          targetTile.side.startsWith('branch') ||
          nextId.startsWith('B') ||
          nextId.startsWith('BR');

        let label = targetTile.name;
        let description = targetTile.description;

        if (isShortcut) {
          label = `Atalho — ${targetTile.name} (${targetTile.id})`;
          description =
            targetTile.description ||
            'Caminho diferente com novas oportunidades e desafios para a sua empresa.';
        } else {
          label = `Caminho Normal — ${targetTile.name} (#${targetTile.id})`;
          description =
            targetTile.description ||
            'Continua pelo trajeto principal do tabuleiro.';
        }

        return {
          targetTileId: nextId,
          label,
          description,
          branchType: isShortcut ? 'shortcut' : 'main',
          badgeColor: targetTile.accentColor,
        };
      });
    },
    [getTile]
  );

  // Pausa assíncrona para aguardar escolha do jogador em uma bifurcação
  const promptForkChoice = useCallback(
    (
      playerId: number,
      tileId: string,
      remainingSteps: number,
      isTurnStart: boolean
    ): Promise<string> => {
      const tile = getTile(tileId);
      const options = buildForkOptions(tileId);

      return new Promise((resolve) => {
        forkResolverRef.current = resolve;
        setPendingForkDecision({
          playerId,
          currentTileId: tileId,
          forkTitle: `Caminho Dividido em ${tile.name}`,
          options,
          remainingSteps,
          isTurnStart,
        });
      });
    },
    [getTile, buildForkOptions]
  );

  // Callback chamado quando o jogador seleciona uma rota no modal de bifurcação
  const handleForkRouteSelected = (chosenNextTileId: string) => {
    if (!isLocalControllerRef.current) return;
    if (forkResolverRef.current) {
      const resolver = forkResolverRef.current;
      forkResolverRef.current = null;
      setPendingForkDecision(null);
      resolver(chosenNextTileId);
    }
  };

  // Refs sincronizadas para leitura segura e sem stale-closures nos fluxos assíncronos (v1.2.2)
  const companyOwnershipRef = useRef<CompanyOwnershipState>(companyOwnership);
  companyOwnershipRef.current = companyOwnership;

  const playersRef = useRef<Player[]>(players);
  playersRef.current = players;

  const applyOnlineSnapshot = useCallback((raw: unknown) => {
    const next = raw as OnlineGameSnapshot | null;
    if (
      !next ||
      !Array.isArray(next.players) ||
      !next.boardResult ||
      !Array.isArray(next.boardResult.tiles) ||
      !next.companyOwnership ||
      !next.companyOperations
    ) {
      return;
    }

    suppressOnlineSendRef.current = true;

    playersRef.current = next.players;
    companyOwnershipRef.current = next.companyOwnership;
    companyOperationsRef.current = next.companyOperations;
    currentSeasonRef.current = next.currentSeason;
    seasonLapsRef.current = next.seasonLapsCompleted;
    activatedEventsRef.current = next.activatedMarketEvents;

    setGameStatus(next.gameStatus);
    setGameMode(next.gameMode);
    setPlayers(next.players);
    setActivePlayerIndex(next.activePlayerIndex);
    setCurrentTurn(next.currentTurn);
    setDiceResult(next.diceResult);
    setIsRolling(next.isRolling);
    setIsMoving(next.isMoving);
    setMovementStatusText(next.movementStatusText);
    setPendingForkDecision(next.pendingForkDecision);
    setActiveChallengeCard(next.activeChallengeCard);
    setPendingCardResult(next.pendingCardResult);
    setHistoryLogs(next.historyLogs);
    setPendingCompanyPurchase(next.pendingCompanyPurchase);
    setIsCompanyMarketOpen(next.isCompanyMarketOpen);
    setIsBrokerageOpen(next.isBrokerageOpen);
    setActiveBrokerageTileId(next.activeBrokerageTileId);
    setPendingResaleOffers(next.pendingResaleOffers);
    setIsNeedsRecoveryOpen(next.isNeedsRecoveryOpen);
    setCurrentSeason(next.currentSeason);
    setSeasonLapsCompleted(next.seasonLapsCompleted);
    setActivatedMarketEvents(next.activatedMarketEvents);
    setSelectedForkCount(next.selectedForkCount);
    setBoardResult(next.boardResult);
    setCompanyOwnership(next.companyOwnership);
    setCompanyPlacements(next.companyPlacements);
    setCompanyOperations(next.companyOperations);
    setUsedChallengeCardIds(next.usedChallengeCardIds);
    setSeatOwners(next.seatOwners || {});
    setGenerationFailureState(null);
  }, []);

  useEffect(() => {
    if (!isOnline) {
      onlineRoom.setSnapshotHandler(null);
      return;
    }
    onlineRoom.setSnapshotHandler(applyOnlineSnapshot);
    return () => onlineRoom.setSnapshotHandler(null);
  }, [isOnline, onlineRoom.setSnapshotHandler, applyOnlineSnapshot]);

  const gameSnapshot = useMemo<OnlineGameSnapshot>(() => ({
      gameStatus,
      gameMode,
      players,
      activePlayerIndex,
      currentTurn,
      diceResult,
      isRolling,
      isMoving,
      movementStatusText,
      pendingForkDecision,
      activeChallengeCard,
      pendingCardResult,
      historyLogs,
      pendingCompanyPurchase,
      isCompanyMarketOpen,
      isBrokerageOpen,
      activeBrokerageTileId,
      pendingResaleOffers,
      isNeedsRecoveryOpen,
      currentSeason,
      seasonLapsCompleted,
      activatedMarketEvents,
      selectedForkCount,
      boardResult,
      companyOwnership,
      companyPlacements,
      companyOperations,
      usedChallengeCardIds,
      seatOwners,
  }), [
    gameStatus,
    gameMode,
    players,
    activePlayerIndex,
    currentTurn,
    diceResult,
    isRolling,
    isMoving,
    movementStatusText,
    pendingForkDecision,
    activeChallengeCard,
    pendingCardResult,
    historyLogs,
    pendingCompanyPurchase,
    isCompanyMarketOpen,
    isBrokerageOpen,
    activeBrokerageTileId,
    pendingResaleOffers,
    isNeedsRecoveryOpen,
    currentSeason,
    seasonLapsCompleted,
    activatedMarketEvents,
    selectedForkCount,
    boardResult,
    companyOwnership,
    companyPlacements,
    companyOperations,
    usedChallengeCardIds,
    seatOwners,
  ]);

  useEffect(() => {
    if (!isOnline) return;
    if (suppressOnlineSendRef.current) {
      suppressOnlineSendRef.current = false;
      return;
    }
    // Antes da partida, somente o anfitrião publica. Assim, o menu local de um
    // convidado que acabou de entrar nunca sobrescreve uma partida em andamento.
    if (gameStatus === 'setup' && onlineRoom.role !== 'host') return;

    onlineRoom.sendSnapshot(gameSnapshot);
  }, [isOnline, onlineRoom.role, onlineRoom.sendSnapshot, gameSnapshot, gameStatus]);

  // Partidas locais (não multiplayer) ficam guardadas no navegador para "Continuar partida".
  const [hasSavedLocalGame, setHasSavedLocalGame] = useState<boolean>(() => hasLocalGameSave());
  useEffect(() => {
    if (isOnline) return;
    if (gameStatus === 'ended') {
      clearLocalGameSave();
      setHasSavedLocalGame(false);
      return;
    }
    if (gameStatus !== 'playing' || gameSnapshot.players.length === 0) return;
    // Só grava em momentos estáveis: animações e escolhas pendentes não podem ser retomadas.
    if (
      gameSnapshot.isRolling ||
      gameSnapshot.isMoving ||
      gameSnapshot.pendingForkDecision ||
      gameSnapshot.activeChallengeCard ||
      gameSnapshot.pendingCardResult ||
      gameSnapshot.pendingCompanyPurchase ||
      gameSnapshot.isBrokerageOpen ||
      gameSnapshot.isNeedsRecoveryOpen
    ) return;
    if (saveLocalGame({ ...gameSnapshot, seatOwners: {} })) setHasSavedLocalGame(true);
  }, [isOnline, gameStatus, gameSnapshot]);

  const handleContinueLocalGame = useCallback(() => {
    if (isOnline) return;
    const saved = loadLocalGame();
    if (!saved) {
      setHasSavedLocalGame(false);
      return;
    }
    applyOnlineSnapshot({ ...saved, gameStatus: 'playing', diceResult: null, movementStatusText: '' });
    suppressOnlineSendRef.current = false;
  }, [isOnline, applyOnlineSnapshot]);


  useEffect(() => {
    if (!isOnline || gameStatus !== 'playing' || players.length === 0) return;
    setSeatOwners((previous) => reassignDepartedSeats(previous, onlineRoom.members));
  }, [isOnline, gameStatus, players.length, onlineRoom.members]);

  // Apresenta oportunidade opcional de compra se o jogador terminar o movimento em uma casa com empresa sem dono (v1.2.2)
  const promptCompanyPurchase = useCallback(
    (player: Player, tileId: string): Promise<void> => {
      const company = getCompanyForTile(tileId, companyPlacements);
      // Condição estrita: não oferecer se a empresa não existir ou já tiver proprietário
      if (!company || companyOwnershipRef.current[company.id] !== null) {
        return Promise.resolve();
      }

      return new Promise<void>((resolve) => {
        companyPurchaseResolverRef.current = resolve;
        setPendingCompanyPurchase({
          company,
          player,
          tileId,
        });
      });
    },
    [companyPlacements]
  );

  // Helper puro para registrar volta completada e coordenar transição de temporada (GENOVA v1.2.4)
  // Arquitetura limpa: cálculo puro desacoplado, sem efeitos colaterais dentro de atualizadores de estado
  const registerLapCompleted = useCallback(
    (playerId: number) => {
      const activePlayers = playersRef.current;
      const curSeason = currentSeasonRef.current;
      const curLaps = seasonLapsRef.current;
      const curEvents = activatedEventsRef.current;

      // Executa a transição através da função pura, determinística e livre de efeitos colaterais
      const result = computeLapAndSeasonTransition(
        playerId,
        curSeason,
        curLaps,
        activePlayers,
        curEvents
      );

      // 1. Atualiza o estado de seasonLapsCompleted como valor direto e puro
      seasonLapsRef.current = result.nextSeasonLaps;
      setSeasonLapsCompleted(result.nextSeasonLaps);

      // 2. Se e somente se ocorreu transição de temporada (todos completaram ao menos 1 volta):
      if (result.transitionOccurred) {
        currentSeasonRef.current = result.nextSeason;
        setCurrentSeason(result.nextSeason);

        if (result.newActivatedEvents.length > 0) {
          const nextEvents = [...curEvents, ...result.newActivatedEvents];
          activatedEventsRef.current = nextEvents;
          setActivatedMarketEvents(nextEvents);
        }

        const seasonLog: GameHistoryLog = {
          id: `${Date.now()}-season-${result.nextSeason}`,
          turnNumber: currentTurn,
          playerId,
          playerName: 'Mercado Corporativo',
          playerColorHex: '#38bdf8',
          fromTileId: '39',
          toTileId: '0',
          fromTileName: 'Transição Coletiva',
          toTileName: `Temporada ${result.nextSeason}`,
          challengeDecision: `Início da Temporada ${result.nextSeason}! Novos requisitos e oportunidades liberadas no mercado.`,
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };
        setHistoryLogs((hPrev) => [...hPrev, seasonLog]);
      }
    },
    [currentTurn]
  );

  // Valida e efetua a transação lógica única de compra de empresa (v1.2.2 & v1.2.4)
  const handleConfirmCompanyPurchase = (companyId: string) => {
    if (!isLocalControllerRef.current || !pendingCompanyPurchase) return;
    const { company, player, tileId } = pendingCompanyPurchase;

    // 1. Validação: Jogador deve ser o ativo
    const currActivePlayer = playersRef.current[activePlayerIndex];
    if (!currActivePlayer || currActivePlayer.id !== player.id) {
      console.warn('[GENOVA v1.1.0.1] Falha de validação: Jogador não é o jogador ativo.');
      handleCancelCompanyPurchase();
      return;
    }

    // 2. Validação: Empresa deve estar sem proprietário
    if (companyOwnershipRef.current[companyId] !== null) {
      console.warn('[GENOVA v1.1.0.1] Falha de validação: Empresa já possui proprietário.');
      handleCancelCompanyPurchase();
      return;
    }

    // 3. Validação: Disponibilidade Sazonal (v1.2.4)
    if (!isCompanySeasonallyAvailable(company.id, currentSeasonRef.current, activatedEventsRef.current)) {
      console.warn('[GENOVA v1.1.0.1] Falha de validação: Empresa bloqueada para aquisição na temporada atual.');
      handleCancelCompanyPurchase();
      return;
    }

    // 4. Validação: Requisitos de Aquisição (Patrimônio Líquido, Voltas e Setores) (v1.2.4)
    const acqStatus = evaluateCompanyAcquisitionStatus(
      company,
      currActivePlayer,
      companyOwnershipRef.current,
      currentSeasonRef.current,
      activatedEventsRef.current
    );
    if (!acqStatus.meetsRequirements) {
      console.warn('[GENOVA v1.1.0.1] Falha de validação: Requisitos de aquisição não atendidos.', acqStatus.blockingReasons);
      handleCancelCompanyPurchase();
      return;
    }

    // 5. Validação: Saldo suficiente
    if (currActivePlayer.cash < company.basePrice) {
      console.warn('[GENOVA v1.1.0.1] Falha de validação: Saldo insuficiente.');
      handleCancelCompanyPurchase();
      return;
    }

    // 6. Saldo resultante não pode ser negativo
    const newCash = currActivePlayer.cash - company.basePrice;
    if (newCash < 0) {
      console.warn('[GENOVA v1.1.0.1] Falha de validação: Saldo não pode ficar negativo.');
      handleCancelCompanyPurchase();
      return;
    }

    // Transação lógica única atômica: débito de dinheiro e atribuição de propriedade
    const nextPlayers = playersRef.current.map((p) =>
      p.id === currActivePlayer.id
        ? {
            ...p,
            cash: newCash,
          }
        : p
    );
    playersRef.current = nextPlayers;
    setPlayers(nextPlayers);

    const nextOwnership: CompanyOwnershipState = {
      ...companyOwnershipRef.current,
      [companyId]: currActivePlayer.id,
    };
    companyOwnershipRef.current = nextOwnership;
    setCompanyOwnership(nextOwnership);

    const nextOps: CompaniesOperationalStateMap = {
      ...companyOperationsRef.current,
      [companyId]: {
        ...(companyOperationsRef.current[companyId] ||
          createInitialCompanyOperationalState(companyId, currActivePlayer.id)),
        ownerId: currActivePlayer.id,
      },
    };
    companyOperationsRef.current = nextOps;
    setCompanyOperations(nextOps);

    sounds.playLapChime();

    // Registro no histórico da partida
    const purchaseLog: GameHistoryLog = {
      id: `${Date.now()}-${Math.random()}`,
      turnNumber: currentTurn,
      playerId: currActivePlayer.id,
      playerName: currActivePlayer.name,
      playerColorHex: currActivePlayer.color.hex,
      fromTileId: tileId,
      toTileId: tileId,
      challengeDecision: `Aquisição da empresa ${company.name} por ${formatCurrencyCents(company.basePrice)}`,
      consequenceFeedback: `Capital investido: ${formatCurrencyCents(company.basePrice)}. Saldo restante em caixa: ${formatCurrencyCents(newCash)}.`,
      gameMode,
      timestamp: new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    setHistoryLogs((prev) => [...prev, purchaseLog]);

    setPendingCompanyPurchase(null);
    if (companyPurchaseResolverRef.current) {
      const resolver = companyPurchaseResolverRef.current;
      companyPurchaseResolverRef.current = null;
      resolver();
    }
  };

  const handleCancelCompanyPurchase = () => {
    if (!isLocalControllerRef.current) return;
    setPendingCompanyPurchase(null);
    if (companyPurchaseResolverRef.current) {
      const resolver = companyPurchaseResolverRef.current;
      companyPurchaseResolverRef.current = null;
      resolver();
    }
  };

  // =========================================================================
  // SISTEMA DE CORRETORAS, REVENDA P2P E RECOMPRA PELO MERCADO (GENOVA v1.2.3)
  // =========================================================================

  const promptBrokerage = useCallback(
    (player: Player, tileId: string): Promise<void> => {
      return new Promise<void>((resolve) => {
        brokerageResolverRef.current = resolve;
        setActiveBrokerageTileId(tileId);
        setIsBrokerageOpen(true);
      });
    },
    []
  );

  const handleCloseBrokerage = () => {
    if (!isLocalControllerRef.current) return;
    setIsBrokerageOpen(false);
    if (brokerageResolverRef.current) {
      const resolver = brokerageResolverRef.current;
      brokerageResolverRef.current = null;
      resolver();
    }
  };

  // Transferência atômica P2P entre jogadores na Corretora (centavos inteiros + caixa/estoque/galpão acompanham a empresa)
  const handleSellToPlayer = async (
    companyId: string,
    buyerPlayerId: number,
    askingPrice: number
  ): Promise<{ success: boolean; error?: string }> => {
    // 1. Validação: Vendedor deve ser o jogador ativo
    const currActivePlayer = playersRef.current[activePlayerIndex];
    if (!currActivePlayer) {
      return { success: false, error: 'Jogador ativo inválido.' };
    }

    // 2. Validação: A empresa deve existir no catálogo
    const company = COMPANIES_MAP.get(companyId);
    if (!company) {
      return { success: false, error: 'Empresa não encontrada no catálogo.' };
    }

    // 3. Validação: A empresa deve pertencer ao vendedor
    if (companyOwnershipRef.current[companyId] !== currActivePlayer.id) {
      return { success: false, error: 'A empresa não pertence ao jogador vendedor.' };
    }

    // 4. Validação: O comprador não pode ser o próprio vendedor
    if (buyerPlayerId === currActivePlayer.id) {
      return { success: false, error: 'O comprador não pode ser o próprio vendedor.' };
    }

    const buyerPlayer = playersRef.current.find((p) => p.id === buyerPlayerId);
    if (!buyerPlayer) {
      return { success: false, error: 'Jogador comprador não encontrado.' };
    }

    // 5. Validação: Preço deve ser inteiro positivo em centavos
    if (askingPrice <= 0 || !Number.isSafeInteger(askingPrice)) {
      return { success: false, error: 'O preço acordado deve ser um valor válido maior que §0,00.' };
    }

    // 6. Validação: Comprador deve ter saldo suficiente
    if (buyerPlayer.cash < askingPrice) {
      return {
        success: false,
        error: `Saldo insuficiente de ${buyerPlayer.name}: possui ${formatCurrencyCents(buyerPlayer.cash)}, necessário ${formatCurrencyCents(askingPrice)}.`,
      };
    }

    const currentOp =
      companyOperationsRef.current[companyId] ||
      createInitialCompanyOperationalState(companyId, currActivePlayer.id);

    const transferResult = transferCompanyBetweenPlayers({
      seller: toEconomyPlayerState(currActivePlayer),
      buyer: toEconomyPlayerState(buyerPlayer),
      company: { ...currentOp, ownerId: currActivePlayer.id },
      askingPriceCents: askingPrice,
    });

    if (!transferResult.ok) {
      return { success: false, error: transferResult.error };
    }

    const {
      updatedSeller,
      updatedBuyer,
      updatedCompany,
      sellerDebtPaidCents,
      sellerNetCashReceivedCents,
    } = transferResult.value;

    // 7. Atualização atômica de dinheiro, propriedade e operação (caixa/estoque/galpão acompanham a empresa)
    const nextPlayers = playersRef.current.map((p) => {
      if (p.id === currActivePlayer.id) {
        return {
          ...p,
          cash: updatedSeller.cashCents,
          medicalDebt: updatedSeller.medicalDebtCents,
        };
      }
      if (p.id === buyerPlayer.id) {
        return { ...p, cash: updatedBuyer.cashCents };
      }
      return p;
    });
    playersRef.current = nextPlayers;
    setPlayers(nextPlayers);

    const nextOwnership: CompanyOwnershipState = {
      ...companyOwnershipRef.current,
      [companyId]: buyerPlayer.id,
    };
    companyOwnershipRef.current = nextOwnership;
    setCompanyOwnership(nextOwnership);

    const nextOps: CompaniesOperationalStateMap = {
      ...companyOperationsRef.current,
      [companyId]: updatedCompany,
    };
    companyOperationsRef.current = nextOps;
    setCompanyOperations(nextOps);

    // Remove qualquer oferta pendente para esta empresa
    setPendingResaleOffers((prev) => prev.filter((o) => o.companyId !== companyId));

    sounds.playLapChime();

    // Histórico de transação com detalhamento transparente de recebimento bruto, dívida médica e líquido
    const p2pFinancialBreakdown = formatBrokerageReceivableBreakdown({
      grossAmount: askingPrice,
      debtPaid: sellerDebtPaidCents,
      netCashReceived: sellerNetCashReceivedCents,
      remainingDebt: updatedSeller.medicalDebtCents,
      finalCash: updatedSeller.cashCents,
    });

    const tradeLog: GameHistoryLog = {
      id: `${Date.now()}-${Math.random()}`,
      turnNumber: currentTurn,
      playerId: currActivePlayer.id,
      playerName: currActivePlayer.name,
      playerColorHex: currActivePlayer.color.hex,
      fromTileId: activeBrokerageTileId,
      toTileId: activeBrokerageTileId,
      challengeDecision:
        sellerDebtPaidCents > 0
          ? `Venda P2P: ${currActivePlayer.name} vendeu ${company.name} para ${buyerPlayer.name} (Bruto: ${formatCurrencyCents(askingPrice)} | Dívida médica: -${formatCurrencyCents(sellerDebtPaidCents)} | Líquido: +${formatCurrencyCents(sellerNetCashReceivedCents)} | Dívida restante: ${formatCurrencyCents(updatedSeller.medicalDebtCents)})`
          : `Venda P2P: ${currActivePlayer.name} transferiu ${company.name} para ${buyerPlayer.name} (Bruto: ${formatCurrencyCents(askingPrice)} | Dívida médica: -§0,00 | Líquido: +${formatCurrencyCents(sellerNetCashReceivedCents)})`,
      consequenceFeedback: `Transação em Corretora (#${activeBrokerageTileId}). Vendedor — ${p2pFinancialBreakdown} Comprador (${buyerPlayer.name}) pagou ${formatCurrencyCents(askingPrice)} (Caixa: ${formatCurrencyCents(updatedBuyer.cashCents)}).`,
      gameMode,
      timestamp: new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    setHistoryLogs((prev) => [...prev, tradeLog]);

    return { success: true };
  };

  // Recompra pelo Banco com deságio fixo de 20% sobre (preço-base + galpão + estoque ao custo) e liquidação 1:1 do caixa empresarial
  const handleSellToMarket = async (
    companyId: string
  ): Promise<{ success: boolean; error?: string }> => {
    // 1. Validação: Vendedor deve ser o jogador ativo
    const currActivePlayer = playersRef.current[activePlayerIndex];
    if (!currActivePlayer) {
      return { success: false, error: 'Jogador ativo inválido.' };
    }

    // 2. Validação: A empresa deve existir no catálogo
    const company = COMPANIES_MAP.get(companyId);
    if (!company) {
      return { success: false, error: 'Empresa não encontrada no catálogo.' };
    }

    // 3. Validação: A empresa deve pertencer ao vendedor
    if (companyOwnershipRef.current[companyId] !== currActivePlayer.id) {
      return { success: false, error: 'A empresa não pertence ao jogador vendedor.' };
    }

    const currentOp =
      companyOperationsRef.current[companyId] ||
      createInitialCompanyOperationalState(companyId, currActivePlayer.id);

    // 4. Motor puro de recompra pelo Banco: deságio de 20% só na base aprovada + liquidação 1:1 do caixa empresarial
    const buybackResult = buybackCompanyByBank({
      owner: toEconomyPlayerState(currActivePlayer),
      company: { ...currentOp, ownerId: currActivePlayer.id },
      companyDefinition: company,
      economyParams: UNAPPROVED_EMPTY_ECONOMY_PARAMS,
    });

    if (!buybackResult.ok) {
      return { success: false, error: buybackResult.error };
    }

    const {
      updatedOwner,
      updatedCompany,
      depreciableAssetBaseCents,
      depreciatedAssetPayoutCents,
      liquidatedCompanyCashCents,
      grossTotalPayoutCents,
      debtPaidCents,
      netCashReceivedCents,
    } = buybackResult.value;
    const discountCents = depreciableAssetBaseCents - depreciatedAssetPayoutCents;

    // 5. Atualização atômica: creditar dinheiro (com amortização de dívida) e retornar empresa ao mercado
    const nextPlayers = playersRef.current.map((p) =>
      p.id === currActivePlayer.id
        ? {
            ...p,
            cash: updatedOwner.cashCents,
            medicalDebt: updatedOwner.medicalDebtCents,
          }
        : p
    );
    playersRef.current = nextPlayers;
    setPlayers(nextPlayers);

    const nextOwnership: CompanyOwnershipState = {
      ...companyOwnershipRef.current,
      [companyId]: null,
    };
    companyOwnershipRef.current = nextOwnership;
    setCompanyOwnership(nextOwnership);

    const nextOps: CompaniesOperationalStateMap = {
      ...companyOperationsRef.current,
      [companyId]: updatedCompany,
    };
    companyOperationsRef.current = nextOps;
    setCompanyOperations(nextOps);

    // Remove qualquer oferta pendente para esta empresa
    setPendingResaleOffers((prev) => prev.filter((o) => o.companyId !== companyId));

    sounds.playLapChime();

    // Histórico de transação com detalhamento transparente de recebimento bruto, dívida médica e líquido
    const buybackFinancialBreakdown = formatBrokerageReceivableBreakdown({
      grossAmount: grossTotalPayoutCents,
      debtPaid: debtPaidCents,
      netCashReceived: netCashReceivedCents,
      remainingDebt: updatedOwner.medicalDebtCents,
      finalCash: updatedOwner.cashCents,
    });

    const companyCashDetail =
      liquidatedCompanyCashCents > 0
        ? `, Caixa empresarial liquidado 1:1: +${formatCurrencyCents(liquidatedCompanyCashCents)}`
        : '';

    const buybackLog: GameHistoryLog = {
      id: `${Date.now()}-${Math.random()}`,
      turnNumber: currentTurn,
      playerId: currActivePlayer.id,
      playerName: currActivePlayer.name,
      playerColorHex: currActivePlayer.color.hex,
      fromTileId: activeBrokerageTileId,
      toTileId: activeBrokerageTileId,
      challengeDecision:
        debtPaidCents > 0
          ? `Recompra pelo Mercado: ${company.name} (-20%) — Bruto: ${formatCurrencyCents(grossTotalPayoutCents)} | Dívida médica: -${formatCurrencyCents(debtPaidCents)} | Líquido: +${formatCurrencyCents(netCashReceivedCents)} | Dívida restante: ${formatCurrencyCents(updatedOwner.medicalDebtCents)}`
          : `Recompra pelo Mercado: ${company.name} (-20%) — Bruto: ${formatCurrencyCents(grossTotalPayoutCents)} | Dívida médica: -§0,00 | Líquido: +${formatCurrencyCents(netCashReceivedCents)}`,
      consequenceFeedback: `Ativo devolvido ao mercado na Corretora #${activeBrokerageTileId} (Base de ativos: ${formatCurrencyCents(depreciableAssetBaseCents)}, Deságio 20%: -${formatCurrencyCents(discountCents)}${companyCashDetail}). ${buybackFinancialBreakdown}`,
      gameMode,
      timestamp: new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    setHistoryLogs((prev) => [...prev, buybackLog]);

    return { success: true };
  };

  // Criação de oferta pendente com bloqueio estrito contra duplicidade
  const handleCreatePendingOffer = (
    companyId: string,
    buyerPlayerId: number | null,
    askingPrice: number
  ): { success: boolean; error?: string } => {
    const currActivePlayer = playersRef.current[activePlayerIndex];
    if (!currActivePlayer) return { success: false, error: 'Jogador ativo inválido.' };

    if (pendingResaleOffers.some((o) => o.companyId === companyId)) {
      return { success: false, error: 'Uma empresa não pode possuir duas ofertas pendentes simultaneamente.' };
    }

    const newOffer: PendingCompanyResaleOffer = {
      companyId,
      sellerPlayerId: currActivePlayer.id,
      targetBuyerPlayerId: buyerPlayerId,
      askingPrice,
      createdAt: Date.now(),
    };

    setPendingResaleOffers((prev) => [...prev, newOffer]);
    return { success: true };
  };

  // Cancelamento de oferta pendente sem qualquer alteração financeira
  const handleCancelPendingOffer = (companyId: string) => {
    setPendingResaleOffers((prev) => prev.filter((o) => o.companyId !== companyId));
  };

  // =========================================================================
  // SISTEMA DE NECESSIDADES, SAÚDE E INTERNAÇÃO (GENOVA v1.3.0)
  // =========================================================================

  // Verificação e processamento de internação nos turnos próprios bloqueados:
  // O jogador permanece no Hospital Central (#30) durante todo o período dos 2 turnos próprios bloqueados,
  // e a redução do contador ou alta médica só ocorre após a efetiva conclusão do turno próprio bloqueado (900ms).
  useEffect(() => {
    if (gameStatus !== 'playing' || players.length === 0 || isMoving || isRolling) return;
    if (!isLocalController) return;

    const currPlayer = playersRef.current[activePlayerIndex];
    if (!currPlayer || !currPlayer.hospitalization?.isHospitalized) return;

    if (actionLockRef.current || hospitalTimerRef.current !== null) return;
    actionLockRef.current = true;

    const targetPlayerId = currPlayer.id;
    const turnSnapshot = currentTurn;

    hospitalTimerRef.current = setTimeout(() => {
      hospitalTimerRef.current = null;

      const latestPlayer = playersRef.current.find((p) => p.id === targetPlayerId);
      if (!latestPlayer || !latestPlayer.hospitalization?.isHospitalized) {
        actionLockRef.current = false;
        return;
      }

      const recResult = processHospitalRecoveryTurn(latestPlayer);
      const updatedPlayer = recResult.updatedPlayer;

      const nextPlayers = playersRef.current.map((p) => (p.id === targetPlayerId ? updatedPlayer : p));
      playersRef.current = nextPlayers;
      setPlayers(nextPlayers);

      if (!recResult.discharged) {
        // 1º turno próprio de internação efetivamente concluído -> resta 1 turno próprio no Hospital Central (#30)
        const skipLog: GameHistoryLog = {
          id: `${Date.now()}-hosp-skip-${Math.random()}`,
          turnNumber: turnSnapshot,
          playerId: latestPlayer.id,
          playerName: latestPlayer.name,
          playerColorHex: latestPlayer.color.hex,
          fromTileId: '30',
          toTileId: '30',
          fromTileName: 'Hospital Central da GENOVA',
          toTileName: 'Hospital Central da GENOVA',
          challengeDecision: `🏥 Internação Médica (1/2): ${latestPlayer.name} cumpriu o 1º turno próprio no Hospital Central (${recResult.turnsRemainingAfter} turno restante).`,
          consequenceFeedback: 'Turno próprio suspenso concluído no Hospital Central (#30).',
          gameMode,
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };
        setHistoryLogs((prev) => [...prev, skipLog]);
      } else {
        // 2º turno próprio de internação efetivamente concluído -> Alta Médica concedida e retorno à posição anterior
        const altaLog: GameHistoryLog = {
          id: `${Date.now()}-hosp-alta-${Math.random()}`,
          turnNumber: turnSnapshot,
          playerId: latestPlayer.id,
          playerName: latestPlayer.name,
          playerColorHex: latestPlayer.color.hex,
          fromTileId: '30',
          toTileId: recResult.returnedToTileId,
          fromTileName: 'Hospital Central da GENOVA',
          toTileName: getTile(recResult.returnedToTileId).name,
          challengeDecision: `🏥 Internação Concluída (2/2) & ALTA MÉDICA: ${latestPlayer.name} restaurou a saúde (70/100) e retornou à casa #${recResult.returnedToTileId}!`,
          consequenceFeedback:
            'Dois turnos próprios de recuperação efetivamente cumpridos. Saúde restaurada para 70 e necessidades estabilizadas.',
          gameMode,
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };
        setHistoryLogs((prev) => [...prev, altaLog]);
      }

      setActivePlayerIndex((prev) => (prev + 1) % playersRef.current.length);
      setCurrentTurn((prev) => prev + 1);
      actionLockRef.current = false;
    }, 900);

    return () => {
      if (hospitalTimerRef.current !== null) {
        clearTimeout(hospitalTimerRef.current);
        hospitalTimerRef.current = null;
        actionLockRef.current = false;
      }
    };
  }, [
    activePlayerIndex,
    currentTurn,
    gameStatus,
    players.length,
    isMoving,
    isRolling,
    gameMode,
    getTile,
    isLocalController,
  ]);

  // Função centralizada de finalização de turno próprio com evolução exclusiva do jogador ativo
  const finishActivePlayerTurn = (currActivePlayer: Player) => {
    const latestPlayer =
      playersRef.current.find((p) => p.id === currActivePlayer.id) || currActivePlayer;
    const turnResult = processEndTurnNeedsUpdate(latestPlayer);
    const updatedPlayer = turnResult.updatedPlayer;

    if (turnResult.healthLoss > 0) {
      const penaltyLog: GameHistoryLog = {
        id: `${Date.now()}-health-loss-${Math.random()}`,
        turnNumber: currentTurn,
        playerId: latestPlayer.id,
        playerName: latestPlayer.name,
        playerColorHex: latestPlayer.color.hex,
        fromTileId: latestPlayer.positionTileId,
        toTileId: latestPlayer.positionTileId,
        challengeDecision: `Desgaste Gradual de Saúde: -${turnResult.healthLoss} HP (${turnResult.penaltyReasons.join(', ')}).`,
        consequenceFeedback: `Saúde: ${updatedPlayer.needs.health}/100 · Fome: ${updatedPlayer.needs.hunger}/100 · Cansaço: ${updatedPlayer.needs.fatigue}/100 · Sono: ${updatedPlayer.needs.sleepiness}/100 · Felicidade: ${updatedPlayer.needs.happiness}/100.`,
        gameMode,
        timestamp: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setHistoryLogs((hPrev) => [...hPrev, penaltyLog]);
    }

    if (turnResult.hospitalizationTriggered) {
      sounds.playDiceResult();
      const hospLog: GameHistoryLog = {
        id: `${Date.now()}-hosp-${Math.random()}`,
        turnNumber: currentTurn,
        playerId: latestPlayer.id,
        playerName: latestPlayer.name,
        playerColorHex: latestPlayer.color.hex,
        fromTileId: latestPlayer.positionTileId,
        toTileId: '30',
        fromTileName: getTile(latestPlayer.positionTileId).name,
        toTileName: 'Hospital Central da GENOVA',
        challengeDecision: `🏥 INTERNAÇÃO AUTOMÁTICA NO HOSPITAL CENTRAL (#30): ${turnResult.hospitalizationReason}`,
        consequenceFeedback: `Peão encaminhado ao Hospital Central (Casa #30). Posição anterior registrada: #${latestPlayer.positionTileId}. Cumprirá 2 turnos próprios de recuperação. Custo médico: ${formatCurrencyCents(HOSPITALIZATION_BASE_COST)} (Pago: ${formatCurrencyCents(HOSPITALIZATION_BASE_COST - turnResult.medicalDebtAdded)}, Dívida médica registrada: ${formatCurrencyCents(turnResult.medicalDebtAdded)}).`,
        gameMode,
        timestamp: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setHistoryLogs((hPrev) => [...hPrev, hospLog]);
    }

    const nextPlayers = playersRef.current.map((p) => (p.id === latestPlayer.id ? updatedPlayer : p));
    playersRef.current = nextPlayers;
    setPlayers(nextPlayers);

    setActivePlayerIndex((prev) => (prev + 1) % playersRef.current.length);
    setCurrentTurn((prev) => prev + 1);
    actionLockRef.current = false;
  };

  const handleConfirmRecovery = (option: RecoveryOption, isOwner: boolean) => {
    if (!isLocalControllerRef.current) return;
    const currActivePlayer = playersRef.current[activePlayerIndex];
    if (!currActivePlayer) return;

    try {
      const { updatedPlayer, finalCost, paidFromCash, addedMedicalDebt } = applyRecoveryOption(
        currActivePlayer,
        option,
        isOwner
      );

      const nextPlayers = playersRef.current.map((p) =>
        p.id === currActivePlayer.id ? updatedPlayer : p
      );
      playersRef.current = nextPlayers;
      setPlayers(nextPlayers);

      sounds.playLapChime();

      const recLog: GameHistoryLog = {
        id: `${Date.now()}-rec-${Math.random()}`,
        turnNumber: currentTurn,
        playerId: currActivePlayer.id,
        playerName: currActivePlayer.name,
        playerColorHex: currActivePlayer.color.hex,
        fromTileId: currActivePlayer.positionTileId,
        toTileId: currActivePlayer.positionTileId,
        challengeDecision: `Recuperação (${option.categoryLabel}): ${option.title} — ${formatCurrencyCents(finalCost)}`,
        consequenceFeedback:
          addedMedicalDebt > 0
            ? `Atendimento realizado sem recusa por saldo insuficiente. Pago em caixa: ${formatCurrencyCents(paidFromCash)}. Dívida médica adicionada: +${formatCurrencyCents(addedMedicalDebt)} (Total dívida: ${formatCurrencyCents(updatedPlayer.medicalDebt)}).`
            : `Efeitos aplicados nas necessidades. Saldo em caixa: ${formatCurrencyCents(updatedPlayer.cash)}.`,
        gameMode,
        timestamp: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setHistoryLogs((prev) => [...prev, recLog]);
      setIsNeedsRecoveryOpen(false);
    } catch (err: any) {
      console.warn('[GENOVA v1.1.0.1] Erro na recuperação:', err.message);
    }
  };

  // FLUXO DO MODO B (Somente Cartas): Ao iniciar cada turno, sorteia carta se não houver carta ativa, resultado pendente, movimento ou internação
  useEffect(() => {
    if (
      gameStatus === 'playing' &&
      gameMode === 'cards_only' &&
      isLocalController &&
      !isMoving &&
      !activeChallengeCard &&
      !pendingCardResult &&
      !actionLockRef.current &&
      players.length > 0
    ) {
      const currActivePlayer = players[activePlayerIndex];
      if (!currActivePlayer || currActivePlayer.hospitalization?.isHospitalized) {
        return;
      }
      const usedInGame = [
        ...usedChallengeCardIds,
        ...historyLogs.map((l) => l.challengeCardId || '').filter(Boolean),
      ];
      const nextCard = drawRandomChallengeCard(usedInGame);
      setUsedChallengeCardIds((prev) => [...prev, nextCard.id]);
      sounds.playCardDraw();
      setActiveChallengeCard({
        card: nextCard,
        playerId: currActivePlayer.id,
        gameMode: 'cards_only',
      });
    }
  }, [
    gameStatus,
    gameMode,
    currentTurn,
    activePlayerIndex,
    isMoving,
    activeChallengeCard,
    pendingCardResult,
    players,
    historyLogs,
    usedChallengeCardIds,
    isLocalController,
  ]);

  // Executa o movimento passo a passo decorrente de uma consequência de carta no Modo B (Somente Cartas)
  const executeCardsOnlyMovement = useCallback(
    async (
      card: ChallengeCard,
      selectedOptionId?: string,
      note?: string,
      selectedOutcomeId?: string
    ) => {
      if (actionLockRef.current || isMoving || players.length === 0) return;

      actionLockRef.current = true;
      setActiveChallengeCard(null);

      const activePlayer = players[activePlayerIndex];
      const outcome = getCardResolutionOutcome(card, selectedOptionId, selectedOutcomeId);
      const steps = outcome.steps;

      setIsMoving(true);

      // Status informativo no ticker do HUD
      if (steps > 0) {
        setMovementStatusText(
          `🏃 ${activePlayer.name} avança ${steps} ${steps === 1 ? 'casa' : 'casas'} (${outcome.label})...`
        );
      } else if (steps < 0) {
        setMovementStatusText(
          `↩️ ${activePlayer.name} recua ${Math.abs(steps)} ${Math.abs(steps) === 1 ? 'casa' : 'casas'} (${outcome.label})...`
        );
      } else {
        setMovementStatusText(
          `⏸️ ${activePlayer.name} permanece na casa atual (${outcome.label}).`
        );
      }

      let currentTileId = activePlayer.positionTileId || '0';
      const startTileId = currentTileId;
      let lapsDelta = 0;
      let runningLapsCompleted = activePlayer.lapsCompleted;
      let runningCashCents = activePlayer.cash;
      let runningMedicalDebtCents = activePlayer.medicalDebt;
      let currentBacktrackDebt = activePlayer.lapBacktrackDebt ?? 0;
      let chosenRouteName = '';

      if (steps > 0) {
        // MOVIMENTAÇÃO DE AVANÇO (Grafo direcionado com suporte a bifurcações)
        const startTile = getTile(currentTileId);
        let nextStepOverride: string | null = null;

        // Se o jogador começa seu turno já posicionado em uma bifurcação
        if (startTile.isFork && startTile.nextTileIds.length > 1) {
          const chosenTarget = await promptForkChoice(
            activePlayer.id,
            currentTileId,
            steps,
            true
          );
          nextStepOverride = chosenTarget;
          chosenRouteName = getTile(chosenTarget).side.startsWith('branch')
            ? 'Ramificação Alternativa'
            : 'Circuito Principal';
        }

        let remainingSteps = steps;

        while (remainingSteps > 0) {
          const currentTileObj = getTile(currentTileId);
          let nextTileId: string;

          if (nextStepOverride) {
            nextTileId = nextStepOverride;
            nextStepOverride = null;
          } else if (currentTileObj.isFork && currentTileObj.nextTileIds.length > 1) {
            // Bifurcação encontrada ao longo do percurso
            const chosenTarget = await promptForkChoice(
              activePlayer.id,
              currentTileId,
              remainingSteps,
              false
            );
            nextTileId = chosenTarget;
            chosenRouteName = getTile(chosenTarget).side.startsWith('branch')
              ? 'Ramificação Alternativa'
              : 'Circuito Principal';
          } else {
            nextTileId = currentTileObj.nextTileIds[0] || '0';
          }

          // Regra obrigatória de voltas e liquidação econômica: apenas no cruzamento oficial 39 -> 0 sem débito de retrocesso
          if (currentTileId === '39' && nextTileId === '0') {
            const lapPlayerState: EconomyPlayerState = {
              ...toEconomyPlayerState(activePlayer),
              positionTileId: currentTileId,
              cashCents: runningCashCents,
              medicalDebtCents: runningMedicalDebtCents,
              lapsCompleted: runningLapsCompleted,
              lapBacktrackDebt: currentBacktrackDebt,
            };
            const lapResult = processOfficialLapCrossing(
              lapPlayerState,
              companyOperationsRef.current,
              UNAPPROVED_EMPTY_ECONOMY_PARAMS
            );
            currentBacktrackDebt = lapResult.updatedPlayer.lapBacktrackDebt;

            if (lapResult.isOfficialLap) {
              lapsDelta += 1;
              runningLapsCompleted = lapResult.updatedPlayer.lapsCompleted;
              runningCashCents = lapResult.updatedPlayer.cashCents;
              runningMedicalDebtCents = lapResult.updatedPlayer.medicalDebtCents;
              companyOperationsRef.current = lapResult.updatedCompanies;
              setCompanyOperations(lapResult.updatedCompanies);
              sounds.playLapChime();
              registerLapCompleted(activePlayer.id);

              if (lapResult.totalDividendsGrossCents > 0) {
                const dividendLog: GameHistoryLog = {
                  id: `${Date.now()}-div-${Math.random()}`,
                  turnNumber: currentTurn,
                  playerId: activePlayer.id,
                  playerName: activePlayer.name,
                  playerColorHex: activePlayer.color.hex,
                  fromTileId: '39',
                  toTileId: '0',
                  fromTileName: getTile('39').name,
                  toTileName: getTile('0').name,
                  challengeDecision: `Dividendos de Volta Oficial (#39→#0): Bruto ${formatCurrencyCents(lapResult.totalDividendsGrossCents)}`,
                  consequenceFeedback:
                    lapResult.totalDividendsDebtPaidCents > 0
                      ? `Amortização de dívida médica: -${formatCurrencyCents(lapResult.totalDividendsDebtPaidCents)} | Líquido recebido: +${formatCurrencyCents(lapResult.totalDividendsNetCashCents)} (Caixa: ${formatCurrencyCents(runningCashCents)}).`
                      : `Crédito líquido ao proprietário: +${formatCurrencyCents(lapResult.totalDividendsNetCashCents)} (Caixa: ${formatCurrencyCents(runningCashCents)}).`,
                  gameMode: 'cards_only',
                  timestamp: new Date().toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }),
                };
                setHistoryLogs((prev) => [...prev, dividendLog]);
              }
            } else {
              sounds.playPawnStep();
            }
          } else {
            sounds.playPawnStep();
          }

          currentTileId = nextTileId;
          remainingSteps -= 1;

          // Atualização de posição em tempo real para animação do pulo 3D
          const stepPlayers = playersRef.current.map((p, idx) =>
            idx === activePlayerIndex
              ? {
                  ...p,
                  positionTileId: currentTileId,
                  lapsCompleted: runningLapsCompleted,
                  lapBacktrackDebt: currentBacktrackDebt,
                  cash: runningCashCents,
                  medicalDebt: runningMedicalDebtCents,
                }
              : p
          );
          playersRef.current = stepPlayers;
          setPlayers(stepPlayers);

          await new Promise((resolve) => setTimeout(resolve, 420));
        }

        sounds.playPawnLand();
        await new Promise((resolve) => setTimeout(resolve, 350));
      } else if (steps < 0) {
        // MOVIMENTAÇÃO DE RECUO (Percorre as conexões válidas em sentido reverso)
        let remainingSteps = Math.abs(steps);

        while (remainingSteps > 0) {
          const prevTileId = getPreviousTileId(currentTileId, boardResult.branches);
          // Impede contagem/pagamento artificial de volta ao retroceder #0 -> #39
          if (currentTileId === '0' && prevTileId === '39') {
            currentBacktrackDebt = recordStartBacktrackDebt(currentBacktrackDebt);
          }
          sounds.playPawnStep();

          currentTileId = prevTileId;
          remainingSteps -= 1;

          const backStepPlayers = playersRef.current.map((p, idx) =>
            idx === activePlayerIndex
              ? {
                  ...p,
                  positionTileId: currentTileId,
                  lapBacktrackDebt: currentBacktrackDebt,
                }
              : p
          );
          playersRef.current = backStepPlayers;
          setPlayers(backStepPlayers);

          await new Promise((resolve) => setTimeout(resolve, 420));
        }

        sounds.playPawnLand();
        await new Promise((resolve) => setTimeout(resolve, 350));
      } else {
        // PERMANECE NA MESMA CASA (0 passos)
        sounds.playPawnLand();
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      // Registro completo no histórico
      const fromTileObj = getTile(startTileId);
      const toTileObj = getTile(currentTileId);

      const newLog: GameHistoryLog = {
        id: `${Date.now()}-${Math.random()}`,
        turnNumber: currentTurn,
        playerId: activePlayer.id,
        playerName: activePlayer.name,
        playerColorHex: activePlayer.color.hex,
        fromTileId: startTileId,
        toTileId: currentTileId,
        fromTileName: fromTileObj.name,
        toTileName: toTileObj.name,
        routeTaken: chosenRouteName || undefined,
        lapsDelta,
        challengeCardId: card.id,
        challengeCardTitle: card.title,
        challengeDecision: note || outcome.summary,
        consequenceFeedback: outcome.feedback,
        movementSteps: steps,
        gameMode: 'cards_only',
        timestamp: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };

      setHistoryLogs((prev) => [...prev, newLog]);

      const postMovePlayers = playersRef.current.map((p, idx) =>
        idx === activePlayerIndex
          ? {
              ...p,
              positionTileId: currentTileId,
              lapsCompleted: runningLapsCompleted,
              lapBacktrackDebt: currentBacktrackDebt,
              cash: runningCashCents,
              medicalDebt: runningMedicalDebtCents,
              totalRolls: p.totalRolls + 1,
            }
          : p
      );
      playersRef.current = postMovePlayers;
      setPlayers(postMovePlayers);

      setMovementStatusText('');
      setIsMoving(false);

      // Abre a Tela de Resultado pós-resposta (GENOVA 1.1.4.3)
      setPendingCardResult({
        card,
        playerId: activePlayer.id,
        playerName: activePlayer.name,
        playerColorHex: activePlayer.color.hex,
        gameMode: 'cards_only',
        selectedOptionText: note || outcome.summary,
        classification: outcome.classification,
        feedback: outcome.feedback,
        explanation: card.explanation,
        movementSteps: steps,
        fromTileId: startTileId,
        fromTileName: fromTileObj.name,
        toTileId: currentTileId,
        toTileName: toTileObj.name,
      });

      // O avanço para o próximo jogador ocorrerá somente após o jogador clicar em "Continuar"
    },
    [
      isMoving,
      players,
      activePlayerIndex,
      currentTurn,
      getTile,
      promptForkChoice,
      boardResult.branches,
    ]
  );

  // Callback de resolução de Carta de Desafio
  const handleResolveChallengeCard = (
    cardId: string,
    selectedOptionId?: string,
    note?: string,
    selectedOutcomeId?: string
  ) => {
    if (!isLocalControllerRef.current) return;
    if (gameMode === 'cards_only') {
      if (activeChallengeCard) {
        executeCardsOnlyMovement(
          activeChallengeCard.card,
          selectedOptionId,
          note,
          selectedOutcomeId
        );
      }
      return;
    }

    // Modo Tabuleiro + Cartas: resolve promessa pausada com opção e resultado de debate
    if (cardResolverRef.current) {
      const resolver = cardResolverRef.current;
      cardResolverRef.current = null;
      resolver(selectedOptionId, note, selectedOutcomeId);
    }
  };

  // Callback de continuação controlada após visualização da Tela de Resultado (GENOVA 1.1.4.3)
  const handleContinueFromCardResult = async () => {
    if (!isLocalControllerRef.current) return;
    setPendingCardResult(null);

    if (gameMode === 'board_and_cards') {
      if (cardResultContinueResolverRef.current) {
        const resolver = cardResultContinueResolverRef.current;
        cardResultContinueResolverRef.current = null;
        resolver();
      }
    } else {
      // Modo Somente Cartas:
      // Movimento e resultado da carta concluídos.
      // Interação de fim de movimento: Corretora de Valores (#7, #17, #27) ou Aquisição de Empresa (v1.2.3)
      const currActivePlayer = playersRef.current[activePlayerIndex];
      const targetTileId = currActivePlayer?.positionTileId || '0';
      if (isBrokerageTile(targetTileId)) {
        await promptBrokerage(currActivePlayer, targetTileId);
      } else {
        await promptCompanyPurchase(currActivePlayer, targetTileId);
      }

      // Avança o turno para o próximo jogador com evolução de necessidades
      finishActivePlayerTurn(currActivePlayer);
    }
  };

  // Iniciar nova partida com seleção de modo e bifurcações (v1.1.4.2)
  const handleStartGame = (
    initialPlayers: Player[],
    forkCount: number = selectedForkCount,
    mode: GameMode = gameMode
  ) => {
    if (isOnline && onlineRoom.role !== 'host') {
      setIsOnlineModalOpen(true);
      return;
    }
    clearHospitalTimer();
    setGameMode(mode);
    setSelectedForkCount(forkCount);
    setIsCompanyMarketOpen(false);
    setPendingCompanyPurchase(null);
    companyPurchaseResolverRef.current = null;
    setIsBrokerageOpen(false);
    brokerageResolverRef.current = null;
    setPendingResaleOffers([]);

    // Gera o tabuleiro procedural para ambos os modos (mantendo o tabuleiro 3D visível no modo Somente Cartas)
    const newBoard = generateProceduralBoard(undefined, forkCount);

    if (newBoard.generationFailed) {
      console.warn(
        `[GENOVA v1.1.0.1] Falha na geração procedural de ${forkCount} bifurcações válidas após todas as tentativas.`
      );
      setGenerationFailureState({
        requestedForkCount: forkCount,
        initialPlayers,
        mode,
      });
      return;
    }

    setGenerationFailureState(null);
    setBoardResult(newBoard);

    // Inicializa alocação, posse e estado operacional em centavos das 12 empresas (v1.2.1 & Bloco A.2)
    const initialOwnership = createInitialCompanyOwnership();
    companyOwnershipRef.current = initialOwnership;
    setCompanyOwnership(initialOwnership);
    setCompanyPlacements(resolveCompanyPlacements(newBoard.tiles, newBoard.seed));
    const initialOps = createInitialCompaniesOperationalState();
    companyOperationsRef.current = initialOps;
    setCompanyOperations(initialOps);

    // Reinicia temporadas e eventos determinísticos de mercado (GENOVA v1.2.4)
    setCurrentSeason(1);
    currentSeasonRef.current = 1;
    const initialSeasonLaps: Record<number, number> = {};
    for (const p of initialPlayers) {
      initialSeasonLaps[p.id] = 0;
    }
    setSeasonLapsCompleted(initialSeasonLaps);
    seasonLapsRef.current = initialSeasonLaps;
    setActivatedMarketEvents([]);
    activatedEventsRef.current = [];

    const startedPlayers = initialPlayers.map((p) => ({
      ...p,
      positionTileId: '0',
      lapsCompleted: 0,
      totalRolls: 0,
      score: 0,
      cash: INITIAL_PLAYER_CASH_CENTS,
      needs: { ...INITIAL_PLAYER_NEEDS },
      hospitalization: { ...INITIAL_HOSPITALIZATION_STATE },
      medicalDebt: 0,
      inventory: {},
      lapBacktrackDebt: 0,
    }));
    playersRef.current = startedPlayers;
    setPlayers(startedPlayers);
    setSeatOwners(
      isOnline ? assignSeats(startedPlayers.map((player) => player.id), onlineRoom.members) : {}
    );
    setActivePlayerIndex(0);
    setCurrentTurn(1);
    setDiceResult(null);
    setIsRolling(false);
    setIsMoving(false);
    setMovementStatusText('');
    setPendingForkDecision(null);
    setActiveChallengeCard(null);
    setPendingCardResult(null);
    setHistoryLogs([]);
    setUsedChallengeCardIds([]);
    actionLockRef.current = false;
    forkResolverRef.current = null;
    cardResolverRef.current = null;
    cardResultContinueResolverRef.current = null;
    setGameStatus('playing');
  };

  // Lançar dados e executar movimentação pelo grafo (Exclusivo do Modo Tabuleiro + Cartas)
  const handleRollDice = useCallback(async () => {
    if (
      !isLocalControllerRef.current ||
      actionLockRef.current ||
      isRolling ||
      isMoving ||
      pendingForkDecision !== null ||
      activeChallengeCard !== null ||
      players.length === 0 ||
      gameMode !== 'board_and_cards' ||
      players[activePlayerIndex]?.hospitalization?.isHospitalized
    ) {
      return;
    }

    actionLockRef.current = true;

    // Sorteia os valores dos dados logo no início do lançamento
    // para que a animação 3D saiba exatamente para onde girar e pousar com física realista
    const die1 = Math.floor(Math.random() * 6) + 1;
    const die2 = Math.floor(Math.random() * 6) + 1;
    const total = die1 + die2;

    const result: DiceResult = {
      die1,
      die2,
      total,
      timestamp: Date.now(),
    };

    setDiceResult(result);
    setIsRolling(true);
    sounds.playDiceRoll();

    // Duração total do salto para cima, giros aleatórios em 3D, descida e quiques na mesa
    await new Promise((resolve) => setTimeout(resolve, 1200));

    setIsRolling(false);
    sounds.playDiceResult();

    setIsMoving(true);

    const activePlayer = players[activePlayerIndex];
    let currentTileId = activePlayer.positionTileId || '0';
    const startTileId = currentTileId;
    let lapsDelta = 0;
    let runningLapsCompleted = activePlayer.lapsCompleted;
    let runningCashCents = activePlayer.cash;
    let runningMedicalDebtCents = activePlayer.medicalDebt;
    let currentBacktrackDebt = activePlayer.lapBacktrackDebt ?? 0;
    let chosenRouteName = '';

    // CENÁRIO 2: O jogador já inicia seu turno em cima de uma bifurcação!
    const startTile = getTile(currentTileId);
    let nextStepOverride: string | null = null;

    if (startTile.isFork && startTile.nextTileIds.length > 1) {
      const chosenTarget = await promptForkChoice(
        activePlayer.id,
        currentTileId,
        total,
        true
      );
      nextStepOverride = chosenTarget;
      chosenRouteName = getTile(chosenTarget).side.startsWith('branch')
        ? 'Atalho'
        : 'Caminho Normal';
    }

    let remainingSteps = total;

    // Laço de movimentação passo a passo pelo grafo direcionado
    while (remainingSteps > 0) {
      const currentTileObj = getTile(currentTileId);
      let nextTileId: string;

      if (nextStepOverride) {
        nextTileId = nextStepOverride;
        nextStepOverride = null;
      } else if (currentTileObj.isFork && currentTileObj.nextTileIds.length > 1) {
        // CENÁRIO 1: O jogador alcançou uma bifurcação durante seu movimento com passos restantes!
        const chosenTarget = await promptForkChoice(
          activePlayer.id,
          currentTileId,
          remainingSteps,
          false
        );
        nextTileId = chosenTarget;
        chosenRouteName = getTile(chosenTarget).side.startsWith('branch')
          ? 'Atalho'
          : 'Caminho Normal';
      } else {
        nextTileId = currentTileObj.nextTileIds[0] || '0';
      }

      // Contagem de voltas e liquidação econômica exclusiva na transição oficial 39 -> 0 (bloqueada por débito de retrocesso)
      if (currentTileId === '39' && nextTileId === '0') {
        const lapPlayerState: EconomyPlayerState = {
          ...toEconomyPlayerState(activePlayer),
          positionTileId: currentTileId,
          cashCents: runningCashCents,
          medicalDebtCents: runningMedicalDebtCents,
          lapsCompleted: runningLapsCompleted,
          lapBacktrackDebt: currentBacktrackDebt,
        };
        const lapResult = processOfficialLapCrossing(
          lapPlayerState,
          companyOperationsRef.current,
          UNAPPROVED_EMPTY_ECONOMY_PARAMS
        );
        currentBacktrackDebt = lapResult.updatedPlayer.lapBacktrackDebt;

        if (lapResult.isOfficialLap) {
          lapsDelta += 1;
          runningLapsCompleted = lapResult.updatedPlayer.lapsCompleted;
          runningCashCents = lapResult.updatedPlayer.cashCents;
          runningMedicalDebtCents = lapResult.updatedPlayer.medicalDebtCents;
          companyOperationsRef.current = lapResult.updatedCompanies;
          setCompanyOperations(lapResult.updatedCompanies);
          sounds.playLapChime();
          registerLapCompleted(activePlayer.id);

          if (lapResult.totalDividendsGrossCents > 0) {
            const dividendLog: GameHistoryLog = {
              id: `${Date.now()}-div-${Math.random()}`,
              turnNumber: currentTurn,
              playerId: activePlayer.id,
              playerName: activePlayer.name,
              playerColorHex: activePlayer.color.hex,
              fromTileId: '39',
              toTileId: '0',
              fromTileName: getTile('39').name,
              toTileName: getTile('0').name,
              challengeDecision: `Dividendos de Volta Oficial (#39→#0): Bruto ${formatCurrencyCents(lapResult.totalDividendsGrossCents)}`,
              consequenceFeedback:
                lapResult.totalDividendsDebtPaidCents > 0
                  ? `Amortização de dívida médica: -${formatCurrencyCents(lapResult.totalDividendsDebtPaidCents)} | Líquido recebido: +${formatCurrencyCents(lapResult.totalDividendsNetCashCents)} (Caixa: ${formatCurrencyCents(runningCashCents)}).`
                  : `Crédito líquido ao proprietário: +${formatCurrencyCents(lapResult.totalDividendsNetCashCents)} (Caixa: ${formatCurrencyCents(runningCashCents)}).`,
              gameMode: 'board_and_cards',
              timestamp: new Date().toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
            };
            setHistoryLogs((prev) => [...prev, dividendLog]);
          }
        } else {
          sounds.playPawnStep();
        }
      } else {
        sounds.playPawnStep();
      }

      currentTileId = nextTileId;
      remainingSteps -= 1;

      // Atualiza posição do jogador em tempo real durante a caminhada
      const stepPlayers = playersRef.current.map((p, idx) =>
        idx === activePlayerIndex
          ? {
              ...p,
              positionTileId: currentTileId,
              lapsCompleted: runningLapsCompleted,
              lapBacktrackDebt: currentBacktrackDebt,
              cash: runningCashCents,
              medicalDebt: runningMedicalDebtCents,
            }
          : p
      );
      playersRef.current = stepPlayers;
      setPlayers(stepPlayers);

      await new Promise((resolve) => setTimeout(resolve, 420));
    }

    sounds.playPawnLand();
    await new Promise((resolve) => setTimeout(resolve, 350));

    // Registro detalhado no histórico
    const fromTileObj = getTile(startTileId);
    const toTileObj = getTile(currentTileId);

    const newLog: GameHistoryLog = {
      id: `${Date.now()}-${Math.random()}`,
      turnNumber: currentTurn,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      playerColorHex: activePlayer.color.hex,
      diceRoll: [die1, die2],
      fromTileId: startTileId,
      toTileId: currentTileId,
      fromTileName: fromTileObj.name,
      toTileName: toTileObj.name,
      routeTaken: chosenRouteName || undefined,
      lapsDelta,
      gameMode: 'board_and_cards',
      timestamp: new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    setHistoryLogs((prev) => [...prev, newLog]);

    const postMovePlayers = playersRef.current.map((p, idx) =>
      idx === activePlayerIndex
        ? {
            ...p,
            positionTileId: currentTileId,
            lapsCompleted: runningLapsCompleted,
            lapBacktrackDebt: currentBacktrackDebt,
            cash: runningCashCents,
            medicalDebt: runningMedicalDebtCents,
            totalRolls: p.totalRolls + 1,
          }
        : p
    );
    playersRef.current = postMovePlayers;
    setPlayers(postMovePlayers);

    setIsMoving(false);

    // Ativação de Carta de Desafio na casa de destino (Modo Tabuleiro + Cartas)
    // Passa usedChallengeCardIds para garantir 10 questões por casa sem repetição
    const tileCard = getChallengeCardForTile(currentTileId, usedChallengeCardIds);
    if (tileCard) {
      setUsedChallengeCardIds((prev) => [...prev, tileCard.id]);
      sounds.playCardDraw();
      await new Promise<void>((resolve) => {
        cardResolverRef.current = (
          selectedOptionId?: string,
          note?: string,
          selectedOutcomeId?: string
        ) => {
          const outcome = getCardResolutionOutcome(
            tileCard,
            selectedOptionId,
            selectedOutcomeId
          );
          const scoreDelta = outcome.scorePoints;

          // Atualiza a pontuação do jogador no modo Tabuleiro + Cartas (Mudança B v1.1.4.2)
          const scoredPlayers = playersRef.current.map((p, idx) =>
            idx === activePlayerIndex
              ? {
                  ...p,
                  score: (p.score || 0) + scoreDelta,
                }
              : p
          );
          playersRef.current = scoredPlayers;
          setPlayers(scoredPlayers);

          const cardResolutionLog: GameHistoryLog = {
            id: `${Date.now()}-${Math.random()}`,
            turnNumber: currentTurn,
            playerId: activePlayer.id,
            playerName: activePlayer.name,
            playerColorHex: activePlayer.color.hex,
            challengeCardId: tileCard.id,
            challengeCardTitle: tileCard.title,
            challengeDecision: note || outcome.summary,
            consequenceFeedback: outcome.feedback,
            scoreDelta: scoreDelta,
            gameMode: 'board_and_cards',
            timestamp: new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          };
          setHistoryLogs((prev) => [...prev, cardResolutionLog]);

          // Fecha o modal do desafio
          setActiveChallengeCard(null);

          // Abre a Tela de Resultado pós-resposta (GENOVA 1.1.4.3)
          // O placar ao vivo no canto superior direito já reflete imediatamente a pontuação atualizada!
          setPendingCardResult({
            card: tileCard,
            playerId: activePlayer.id,
            playerName: activePlayer.name,
            playerColorHex: activePlayer.color.hex,
            gameMode: 'board_and_cards',
            selectedOptionText: note || outcome.summary,
            classification: outcome.classification,
            feedback: outcome.feedback,
            explanation: tileCard.explanation,
            scorePoints: scoreDelta,
          });

          // Armazena o resolver para avançar o turno somente quando o jogador clicar em "Continuar"
          cardResultContinueResolverRef.current = resolve;
        };

        setActiveChallengeCard({
          card: tileCard,
          playerId: activePlayer.id,
          triggerTileId: currentTileId,
          triggerTileName: toTileObj.name,
          gameMode: 'board_and_cards',
        });
      });
    }

    // Interação de fim de movimento: Corretora de Valores (#7, #17, #27) ou Aquisição de Empresa (v1.2.3)
    const latestMovedPlayer = playersRef.current[activePlayerIndex] || activePlayer;
    if (isBrokerageTile(currentTileId)) {
      await promptBrokerage(latestMovedPlayer, currentTileId);
    } else {
      await promptCompanyPurchase(latestMovedPlayer, currentTileId);
    }

    // Avança o turno para o próximo jogador com evolução de necessidades
    finishActivePlayerTurn(playersRef.current[activePlayerIndex] || latestMovedPlayer);
  }, [
    actionLockRef,
    isRolling,
    isMoving,
    pendingForkDecision,
    activeChallengeCard,
    players,
    activePlayerIndex,
    currentTurn,
    getTile,
    gameMode,
    promptForkChoice,
    promptCompanyPurchase,
    promptBrokerage,
    usedChallengeCardIds,
  ]);

  // Reiniciar partida mantendo os mesmos jogadores e limpando estados temporários
  const handleRestartGame = () => {
    if (isOnline && onlineRoom.role !== 'host') return;
    clearHospitalTimer();
    setIsResetModalOpen(false);
    actionLockRef.current = false;
    forkResolverRef.current = null;
    cardResolverRef.current = null;
    setActiveChallengeCard(null);
    setPendingCardResult(null);
    cardResultContinueResolverRef.current = null;
    setIsCompanyMarketOpen(false);
    setPendingCompanyPurchase(null);
    companyPurchaseResolverRef.current = null;
    setIsBrokerageOpen(false);
    brokerageResolverRef.current = null;
    setPendingResaleOffers([]);
    setIsRolling(false);
    setIsMoving(false);
    setMovementStatusText('');
    setPendingForkDecision(null);
    setDiceResult(null);
    setCurrentTurn(1);
    setActivePlayerIndex(0);
    setHistoryLogs([]);
    setUsedChallengeCardIds([]);
    const resetOwnership = createInitialCompanyOwnership();
    companyOwnershipRef.current = resetOwnership;
    setCompanyOwnership(resetOwnership);
    const resetOps = createInitialCompaniesOperationalState();
    companyOperationsRef.current = resetOps;
    setCompanyOperations(resetOps);
    // Reinicia temporadas e eventos determinísticos de mercado (GENOVA v1.2.4)
    setCurrentSeason(1);
    currentSeasonRef.current = 1;
    const resetSeasonLaps: Record<number, number> = {};
    for (const p of players) {
      resetSeasonLaps[p.id] = 0;
    }
    setSeasonLapsCompleted(resetSeasonLaps);
    seasonLapsRef.current = resetSeasonLaps;
    setActivatedMarketEvents([]);
    activatedEventsRef.current = [];

    const resetPlayers = playersRef.current.map((p) => ({
      ...p,
      positionTileId: '0',
      lapsCompleted: 0,
      totalRolls: 0,
      score: 0,
      cash: INITIAL_PLAYER_CASH_CENTS,
      needs: { ...INITIAL_PLAYER_NEEDS },
      hospitalization: { ...INITIAL_HOSPITALIZATION_STATE },
      medicalDebt: 0,
      inventory: {},
      lapBacktrackDebt: 0,
    }));
    playersRef.current = resetPlayers;
    setPlayers(resetPlayers);
  };

  // Voltar à tela de configuração inicial (Setup)
  const handleReturnToSetup = () => {
    if (isOnline && onlineRoom.role !== 'host') return;
    clearHospitalTimer();
    setIsResetModalOpen(false);
    actionLockRef.current = false;
    forkResolverRef.current = null;
    cardResolverRef.current = null;
    setActiveChallengeCard(null);
    setPendingCardResult(null);
    cardResultContinueResolverRef.current = null;
    setIsCompanyMarketOpen(false);
    setPendingCompanyPurchase(null);
    companyPurchaseResolverRef.current = null;
    setIsBrokerageOpen(false);
    brokerageResolverRef.current = null;
    setPendingResaleOffers([]);
    setIsRolling(false);
    setIsMoving(false);
    setMovementStatusText('');
    setPendingForkDecision(null);
    setDiceResult(null);
    setUsedChallengeCardIds([]);
    const setupOps = createInitialCompaniesOperationalState();
    companyOperationsRef.current = setupOps;
    setCompanyOperations(setupOps);
    setCurrentSeason(1);
    currentSeasonRef.current = 1;
    setSeasonLapsCompleted({});
    seasonLapsRef.current = {};
    setActivatedMarketEvents([]);
    activatedEventsRef.current = [];
    setGameStatus('setup');
  };

  const activePlayer = players[activePlayerIndex] || players[0];

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#EAF4FB] dark:bg-slate-950 font-sans">
      {/* Tabuleiro 3D e HUD visíveis em ambos os modos (v1.1.4.1) */}
      {gameStatus === 'playing' && players.length > 0 && (
        <GameHUD
          players={players}
          activePlayerId={activePlayer?.id || 1}
          currentTurn={currentTurn}
          isRolling={isRolling}
          isMoving={isMoving}
          hasPendingDecision={pendingForkDecision !== null}
          diceResult={diceResult}
          cameraView={cameraView}
          historyLogs={historyLogs}
          tiles={boardTiles}
          gameMode={gameMode}
          activeChallengeTitle={activeChallengeCard?.card.title}
          movementStatusText={movementStatusText}
          companyOwnership={companyOwnership}
          currentSeason={currentSeason}
          activatedEvents={activatedMarketEvents}
          onOpenNeedsRecovery={() => setIsNeedsRecoveryOpen(true)}
          onOpenActiveCard={() => {
            // Reabre a carta se estiver minimizada
            if (activeChallengeCard) {
              sounds.playClick();
            }
          }}
          onOpenCompanyMarket={() => setIsCompanyMarketOpen(true)}
          onOpenBrokerage={() => {
            setActiveBrokerageTileId(activePlayer?.positionTileId || '7');
            setIsBrokerageOpen(true);
          }}
          onOpenIntroVideo={() => setIsPlayingOpeningVideo(true)}
          onRollDice={handleRollDice}
          onChangeCamera={handleChangeCamera}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          canZoomIn={zoomState.canZoomIn}
          canZoomOut={zoomState.canZoomOut}
          onOpenRules={() => setIsRulesOpen(true)}
          onRequestReset={() => setIsResetModalOpen(true)}
          onExitGame={() => setIsResetModalOpen(true)}
        >
          <BoardErrorBoundary onReturnToMenu={handleReturnToSetup}>
            <Board3D
              ref={board3DRef}
              players={players}
              activePlayerId={activePlayer?.id || 1}
              cameraView={cameraView}
              cameraPresetTick={cameraPresetTick}
              diceResult={gameMode === 'board_and_cards' ? diceResult : null}
              isRolling={isRolling}
              isMoving={isMoving}
              tiles={boardTiles}
              companyPlacements={companyPlacements}
              companyOwnership={companyOwnership}
              onZoomStateChange={setZoomState}
            />
          </BoardErrorBoundary>
        </GameHUD>
      )}

      {/* Modal de Necessidades, Saúde & Serviços de Recuperação (v1.3.0) */}
      {isNeedsRecoveryOpen && activePlayer && (
        <NeedsRecoveryModal
          isOpen={isNeedsRecoveryOpen}
          onClose={() => setIsNeedsRecoveryOpen(false)}
          player={activePlayer}
          currentDistrictId={getTile(activePlayer.positionTileId || '0').districtId}
          companyOwnership={companyOwnership}
          onConfirmRecovery={handleConfirmRecovery}
        />
      )}

      {/* Modal Interativo de Decisão de Bifurcação (Suportado em Ambos os Modos) */}
      {pendingForkDecision && activePlayer && (
        <ForkChoiceModal
          decision={pendingForkDecision}
          activePlayer={activePlayer}
          onSelectRoute={handleForkRouteSelected}
        />
      )}

      {/* Modal de Desafio Corporativo (Suporta Ambos os Modos: Tabuleiro + Cartas e Somente Cartas) */}
      {activeChallengeCard && (
        <ChallengeCardModal
          card={activeChallengeCard.card}
          player={players.find((p) => p.id === activeChallengeCard.playerId) || activePlayer}
          triggerTileName={activeChallengeCard.triggerTileName}
          gameMode={gameMode}
          onResolve={handleResolveChallengeCard}
        />
      )}

      {/* Tela de Resultado Pós-Resposta (GENOVA 1.1.4.3) */}
      {pendingCardResult && (
        <CardResultModal
          resultState={pendingCardResult}
          onContinue={handleContinueFromCardResult}
        />
      )}

      {/* Modal de Oferta Opcional de Compra de Empresa (v1.2.2 & v1.2.4) */}
      {pendingCompanyPurchase && (
        <CompanyPurchaseModal
          company={pendingCompanyPurchase.company}
          player={pendingCompanyPurchase.player}
          companyOwnership={companyOwnership}
          currentSeason={currentSeason}
          activatedEvents={activatedMarketEvents}
          onConfirm={handleConfirmCompanyPurchase}
          onCancel={handleCancelCompanyPurchase}
        />
      )}

      {/* Modal de Consulta ao Mercado de Empresas (v1.2.2 & v1.2.4) */}
      <CompanyMarketModal
        isOpen={isCompanyMarketOpen}
        onClose={() => setIsCompanyMarketOpen(false)}
        companyOwnership={companyOwnership}
        companyPlacements={companyPlacements}
        players={players}
        activePlayerId={activePlayer?.id || 1}
        currentSeason={currentSeason}
        activatedEvents={activatedMarketEvents}
      />

      {/* Modal de Corretora, Revenda P2P e Recompra pelo Mercado (GENOVA v1.2.3) */}
      {isBrokerageOpen && activePlayer && (
        <BrokerageModal
          isOpen={isBrokerageOpen}
          onClose={handleCloseBrokerage}
          activePlayer={activePlayer}
          players={players}
          companyOwnership={companyOwnership}
          companyOperations={companyOperations}
          brokerageTileId={activeBrokerageTileId}
          onSellToPlayer={handleSellToPlayer}
          onSellToMarket={handleSellToMarket}
          pendingOffers={pendingResaleOffers}
          onCreatePendingOffer={handleCreatePendingOffer}
          onCancelPendingOffer={handleCancelPendingOffer}
        />
      )}

      {/* Tela de Configuração Inicial (Menu) */}
      {gameStatus === 'setup' && (
        <StartScreen
          initialGameMode={gameMode}
          initialForkCount={selectedForkCount}
          onStartGame={handleStartGame}
          onOpenRules={() => setIsRulesOpen(true)}
          onOpenChangelog={() => setIsChangelogOpen(true)}
          onOpenIntroVideo={() => setIsPlayingOpeningVideo(true)}
          onOpenOnlineRoom={() => setIsOnlineModalOpen(true)}
          onlineRoomCode={isOnline ? onlineRoom.code : null}
          isOnlineGuest={isOnline && onlineRoom.role !== 'host'}
          canContinueGame={!isOnline && hasSavedLocalGame}
          onContinueGame={handleContinueLocalGame}
        />
      )}

      {isOnline && gameStatus === 'playing' && !isLocalController && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[55] flex items-center justify-center bg-[#081726]/72 backdrop-blur-sm p-5"
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#87CEEB]/30 bg-[#0D2338]/95 px-6 py-7 text-center shadow-[0_24px_64px_rgba(2,10,20,0.55)]">
            <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#87CEEB]">
              Sala {onlineRoom.code}
            </p>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-white">
              Vez de {activePlayer?.name || 'outro jogador'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#B9DDED]">
              Aguarde a jogada. Os controles serão liberados aqui quando chegar a sua vez.
            </p>
            <button
              type="button"
              onClick={() => setIsOnlineModalOpen(true)}
              className="mt-5 min-h-[44px] rounded-xl border border-[#87CEEB]/35 px-4 py-2 text-xs font-bold text-[#87CEEB] hover:bg-[#123B5D] cursor-pointer"
            >
              Ver quem está na sala
            </button>
          </div>
        </div>
      )}

      <OnlineRoomModal
        isOpen={isOnlineModalOpen}
        onClose={() => setIsOnlineModalOpen(false)}
        room={onlineRoom}
      />

      {/* Opening Video Splash (Abertura em Tela Cheia sem pausa, antes do Menu) */}
      <OpeningVideoSplash
        isOpen={isPlayingOpeningVideo}
        isMenuActive={gameStatus === 'setup'}
        onComplete={() => setIsPlayingOpeningVideo(false)}
      />
      <RulesModal isOpen={isRulesOpen} onClose={() => setIsRulesOpen(false)} />
      <ChangelogModal isOpen={isChangelogOpen} onClose={() => setIsChangelogOpen(false)} />
      <ResetConfirmModal
        isOpen={isResetModalOpen}
        onCancel={() => setIsResetModalOpen(false)}
        onConfirmRestart={handleRestartGame}
        onReturnToSetup={handleReturnToSetup}
      />
    </main>
  );
}
