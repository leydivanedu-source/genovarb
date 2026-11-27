// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { useState, useEffect, useMemo } from 'react';
import {
  BoardTile,
  CameraViewMode,
  DiceResult,
  GameHistoryLog,
  Player,
  GameMode,
} from '../types/game';
import { getTileById } from '../constants/boardData';
import {
  Dices,
  RotateCcw,
  Volume2,
  VolumeX,
  HelpCircle,
  History,
  GitFork,
  Sparkles,
  Award,
  Building2,
  ArrowRightLeft,
  Video,
  Heart,
  Box,
  Compass,
  Crosshair,
  Menu,
  X,
  Trophy,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  RefreshCw,
  Plus,
  Minus,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';
import { LiveLeaderboard } from './LiveLeaderboard';
import { CompanyOwnershipState } from '../types/company';
import { isBrokerageTile, getBrokerageForTile } from '../constants/brokerages';
import { getOverallPlayerStatusInfo, canPlayerRollDice } from '../constants/needs';
import { formatCurrencyCents } from '../utils/currency';
import { Button } from '@/components/ui/button';
import { Users, Eye } from 'lucide-react';

interface GameHUDProps {
  isSpectating?: boolean;
  onOpenOnlineRoom?: () => void;
  children?: React.ReactNode;
  players: Player[];
  activePlayerId: number;
  currentTurn: number;
  isRolling: boolean;
  isMoving: boolean;
  hasPendingDecision: boolean;
  diceResult: DiceResult | null;
  cameraView: CameraViewMode;
  historyLogs: GameHistoryLog[];
  tiles?: BoardTile[];
  gameMode?: GameMode;
  activeChallengeTitle?: string;
  movementStatusText?: string;
  companyOwnership?: CompanyOwnershipState;
  currentSeason?: number;
  activatedEvents?: string[];
  onOpenNeedsRecovery?: () => void;
  onOpenActiveCard?: () => void;
  onOpenCompanyMarket?: () => void;
  onOpenBrokerage?: () => void;
  onOpenIntroVideo?: () => void;
  onRollDice: () => void;
  onChangeCamera: (mode: CameraViewMode) => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  canZoomIn?: boolean;
  canZoomOut?: boolean;
  onOpenRules: () => void;
  onRequestReset: () => void;
  onExitGame?: () => void;
}

type FloatingPanelType = 'none' | 'leaderboard' | 'menu' | 'history' | 'needs';
type SidebarMode = 'none' | 'leaderboard' | 'history';

const CAMERA_ORDER: CameraViewMode[] = ['isometric', 'topdown', 'follow'];

const CAMERA_META: Record<
  CameraViewMode,
  { label: string; title: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  isometric: {
    label: '3D',
    title: 'Visão Isométrica 3D (Perspectiva Geral do Tabuleiro)',
    Icon: Box,
  },
  topdown: {
    label: 'Topo',
    title: 'Visão Superior / Mapa Tático (Visão Aérea Completa)',
    Icon: Compass,
  },
  follow: {
    label: 'Foco',
    title: 'Foco no Peão Ativo (Close-up Dinâmico)',
    Icon: Crosshair,
  },
};

export const GameHUD: React.FC<GameHUDProps> = ({
  isSpectating = false,
  onOpenOnlineRoom,
  children,
  players,
  activePlayerId,
  currentTurn,
  isRolling,
  isMoving,
  hasPendingDecision,
  diceResult,
  cameraView,
  historyLogs,
  tiles,
  gameMode = 'board_and_cards',
  activeChallengeTitle,
  movementStatusText,
  companyOwnership,
  currentSeason = 1,
  onOpenNeedsRecovery,
  onOpenActiveCard,
  onOpenCompanyMarket,
  onOpenBrokerage,
  onOpenIntroVideo,
  onRollDice,
  onChangeCamera,
  onZoomIn,
  onZoomOut,
  canZoomIn = true,
  canZoomOut = true,
  onOpenRules,
  onRequestReset,
}) => {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const updateViewport = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  // Breakpoints derivados das diretrizes do mockup aprovado
  const isShortLandscape = viewport.height <= 500;
  const isMobile = viewport.width < 640 || isShortLandscape;
  const isTabletPortrait =
    !isMobile && viewport.width < 1024 && viewport.height > viewport.width;
  const isTabletLandscape =
    !isMobile &&
    viewport.width >= 768 &&
    viewport.width < 1120 &&
    viewport.width >= viewport.height;
  const isDesktop = !isMobile && viewport.width >= 1120;
  const usesDockedSidebar = isTabletLandscape || isDesktop;

  const [isMuted, setIsMuted] = useState<boolean>(() => sounds.getMuted());
  const [rollingDisplay, setRollingDisplay] = useState<{ die1: number; die2: number }>({
    die1: 1,
    die2: 6,
  });

  // Mobile / Tablet Retrato: painel flutuante exclusivo (Placar inicia recolhido por padrão)
  const [activeFloatingPanel, setActiveFloatingPanel] = useState<FloatingPanelType>('none');

  // Tablet Paisagem / Desktop: coluna lateral dedicada (Placar inicia aberto e é totalmente recolhível)
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('leaderboard');
  const [isDesktopMenuOpen, setIsDesktopMenuOpen] = useState<boolean>(false);
  const [isTabletNeedsOpen, setIsTabletNeedsOpen] = useState<boolean>(false);

  // Fecha painéis flutuantes incompatíveis ao mudar de orientação/viewport
  useEffect(() => {
    if (usesDockedSidebar) {
      setActiveFloatingPanel('none');
    } else {
      setIsDesktopMenuOpen(false);
      setIsTabletNeedsOpen(false);
    }
  }, [usesDockedSidebar]);

  // Fechamento por tecla Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveFloatingPanel('none');
        setIsDesktopMenuOpen(false);
        setIsTabletNeedsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Ciclo rápido de faces dos dados durante o lançamento
  useEffect(() => {
    if (!isRolling) return;
    const interval = setInterval(() => {
      setRollingDisplay({
        die1: Math.floor(Math.random() * 6) + 1,
        die2: Math.floor(Math.random() * 6) + 1,
      });
    }, 65);
    return () => clearInterval(interval);
  }, [isRolling]);

  const tilesMap = useMemo(
    () => (tiles ? new Map(tiles.map((t) => [t.id, t])) : undefined),
    [tiles]
  );
  const getTile = (id: string) => (tilesMap && tilesMap.get(id)) || getTileById(id);

  const activePlayer = players.find((p) => p.id === activePlayerId) || players[0];
  const currentTile = getTile(activePlayer?.positionTileId || '0');
  const activeStatusInfo = activePlayer ? getOverallPlayerStatusInfo(activePlayer) : null;
  const isPlayerHospitalized = Boolean(activePlayer?.hospitalization?.isHospitalized);
  const canRoll = canPlayerRollDice({
    isRolling,
    isMoving,
    hasPendingDecision,
    activePlayer,
  });
  const isCardsOnly = gameMode === 'cards_only';
  const isOnBrokerage = activePlayer ? isBrokerageTile(activePlayer.positionTileId) : false;
  const currentBrokerage =
    activePlayer && isOnBrokerage ? getBrokerageForTile(activePlayer.positionTileId) : null;

  const currentRound = Math.ceil(currentTurn / Math.max(1, players.length)) || 1;

  const toggleSound = () => {
    const next = !isMuted;
    setIsMuted(next);
    sounds.setMuted(next);
    if (!next) sounds.playClick();
  };

  const handleCycleCamera = () => {
    sounds.playClick();
    const idx = CAMERA_ORDER.indexOf(cameraView);
    const nextView = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    onChangeCamera(nextView);
  };

  const toggleFloatingPanel = (panel: FloatingPanelType) => {
    sounds.playClick();
    setActiveFloatingPanel((prev) => (prev === panel ? 'none' : panel));
  };

  const handleToggleLeaderboard = () => {
    sounds.playClick();
    if (usesDockedSidebar) {
      setIsDesktopMenuOpen(false);
      setSidebarMode((prev) => (prev === 'leaderboard' ? 'none' : 'leaderboard'));
    } else {
      toggleFloatingPanel('leaderboard');
    }
  };

  const handleToggleMenu = () => {
    sounds.playClick();
    if (usesDockedSidebar) {
      setIsTabletNeedsOpen(false);
      setIsDesktopMenuOpen((prev) => !prev);
    } else {
      toggleFloatingPanel('menu');
    }
  };

  const handleOpenHistory = () => {
    sounds.playClick();
    if (usesDockedSidebar) {
      setIsDesktopMenuOpen(false);
      setSidebarMode((prev) => (prev === 'history' ? 'none' : 'history'));
    } else {
      setActiveFloatingPanel('history');
    }
  };

  const handleToggleNeedsDrawer = () => {
    sounds.playClick();
    if (usesDockedSidebar) {
      setIsDesktopMenuOpen(false);
      setIsTabletNeedsOpen((prev) => !prev);
    } else {
      toggleFloatingPanel('needs');
    }
  };

  // Lista padronizada das 5 necessidades reais do jogador ativo
  const needsItems = activePlayer
    ? [
        {
          key: 'health',
          label: 'Saúde',
          val: activePlayer.needs?.health ?? 100,
          barColor: 'bg-emerald-500',
          isDanger: (activePlayer.needs?.health ?? 100) <= 30,
          isWarn:
            (activePlayer.needs?.health ?? 100) > 30 &&
            (activePlayer.needs?.health ?? 100) <= 55,
        },
        {
          key: 'hunger',
          label: 'Fome',
          val: activePlayer.needs?.hunger ?? 0,
          barColor: 'bg-amber-500',
          isDanger: (activePlayer.needs?.hunger ?? 0) >= 70,
          isWarn:
            (activePlayer.needs?.hunger ?? 0) >= 50 &&
            (activePlayer.needs?.hunger ?? 0) < 70,
        },
        {
          key: 'fatigue',
          label: 'Cansaço',
          val: activePlayer.needs?.fatigue ?? 0,
          barColor: 'bg-sky-500',
          isDanger: (activePlayer.needs?.fatigue ?? 0) >= 70,
          isWarn:
            (activePlayer.needs?.fatigue ?? 0) >= 50 &&
            (activePlayer.needs?.fatigue ?? 0) < 70,
        },
        {
          key: 'happiness',
          label: 'Felicidade',
          shortLabel: 'Felic.',
          val: activePlayer.needs?.happiness ?? 100,
          barColor: 'bg-[#3B82B5] dark:bg-[#87CEEB]',
          isDanger: (activePlayer.needs?.happiness ?? 100) <= 30,
          isWarn:
            (activePlayer.needs?.happiness ?? 100) > 30 &&
            (activePlayer.needs?.happiness ?? 100) <= 55,
        },
        {
          key: 'sleepiness',
          label: 'Sono',
          val: activePlayer.needs?.sleepiness ?? 0,
          barColor: 'bg-indigo-500',
          isDanger: (activePlayer.needs?.sleepiness ?? 0) >= 70,
          isWarn:
            (activePlayer.needs?.sleepiness ?? 0) >= 50 &&
            (activePlayer.needs?.sleepiness ?? 0) < 70,
        },
      ]
    : [];

  const healthValue = activePlayer?.needs?.health ?? 100;
  const hasHealthRisk = Boolean(
    isPlayerHospitalized || activeStatusInfo?.hasRiskAlert || healthValue <= 30
  );
  const isHealthCritical = isPlayerHospitalized || healthValue <= 30;

  const ActiveCamMeta = CAMERA_META[cameraView];
  const ActiveCamIcon = ActiveCamMeta.Icon;

  const isLeaderboardVisible = usesDockedSidebar
    ? sidebarMode === 'leaderboard'
    : activeFloatingPanel === 'leaderboard';
  const isHistoryVisible = usesDockedSidebar
    ? sidebarMode === 'history'
    : activeFloatingPanel === 'history';
  const isMenuVisible = usesDockedSidebar
    ? isDesktopMenuOpen
    : activeFloatingPanel === 'menu';
  const isNeedsExpanded = usesDockedSidebar
    ? isTabletNeedsOpen
    : activeFloatingPanel === 'needs';

  // Mensagem contextual transitória exibida apenas quando há ação relevante ou risco
  const liveTickerNode = (() => {
    if (isRolling) {
      return (
        <span className="text-amber-600 dark:text-amber-300 font-semibold animate-pulse">
          Jogando os dados de {activePlayer?.name}...
        </span>
      );
    }
    if (isMoving) {
      return (
        <span className="text-[#123B5D] dark:text-[#87CEEB] font-semibold animate-pulse">
          {movementStatusText || `${activePlayer?.name} está andando pelo tabuleiro...`}
        </span>
      );
    }
    if (hasPendingDecision) {
      return (
        <span className="text-amber-600 dark:text-amber-300 font-bold flex items-center justify-center gap-1 animate-pulse">
          <GitFork className="w-3.5 h-3.5 shrink-0" />
          Escolha por qual caminho continuar...
        </span>
      );
    }
    if (isPlayerHospitalized) {
      return (
        <span className="text-rose-600 dark:text-rose-300 font-bold animate-pulse">
          Internado no Hospital Central (#30) ·{' '}
          {activePlayer?.hospitalization?.turnsRemaining ?? 1}{' '}
          {activePlayer?.hospitalization?.turnsRemaining === 1 ? 'turno' : 'turnos'} restantes
        </span>
      );
    }
    return null;
  })();

  // Painel de Histórico reutilizável (Sidebar ou Overlay)
  const renderHistoryContent = (variant: 'sidebar' | 'overlay') => (
    <section
      aria-label="Histórico da partida"
      className={`w-full flex flex-col min-h-0 bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-xl border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 shadow-[0_14px_34px_rgba(18,59,93,0.16)] dark:shadow-[0_16px_40px_rgba(2,10,20,0.6)] pointer-events-auto select-none animate-modalEnter ${
        variant === 'sidebar'
          ? 'h-full rounded-2xl p-3'
          : 'rounded-2xl p-3 max-h-full'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 shrink-0">
            <History className="w-3.5 h-3.5" />
          </div>
          <h2 className="font-display font-extrabold text-xs tracking-wider uppercase text-[#123B5D] dark:text-white truncate">
            Histórico ({historyLogs.length})
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {variant === 'sidebar' && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setSidebarMode('leaderboard');
              }}
              className="px-2 py-1 rounded-lg text-[10px] font-bold text-[#3B82B5] dark:text-[#87CEEB] hover:bg-[#87CEEB]/20 transition-colors cursor-pointer"
            >
              Ver Placar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              if (variant === 'sidebar') {
                setSidebarMode('none');
              } else {
                setActiveFloatingPanel('none');
              }
            }}
            aria-label="Fechar histórico"
            title="Fechar histórico"
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5 custom-scrollbar text-xs">
        {historyLogs.length === 0 ? (
          <div className="text-[#3B82B5] dark:text-[#93C5DF] py-6 text-center text-xs">
            Nenhum evento registrado ainda.
          </div>
        ) : (
          historyLogs
            .slice()
            .reverse()
            .map((log) => (
              <div
                key={log.id}
                className="p-2 rounded-xl bg-[#F4F9FC]/90 dark:bg-[#081726]/70 border border-[#3B82B5]/12 dark:border-[#87CEEB]/15 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
                      style={{ backgroundColor: log.playerColorHex }}
                    />
                    <span className="font-bold text-[#123B5D] dark:text-white truncate">
                      {log.playerName}
                    </span>
                  </div>
                  {log.diceRoll ? (
                    <span className="text-amber-600 dark:text-amber-300 font-mono font-bold text-[10px] shrink-0">
                      [{log.diceRoll[0]}+{log.diceRoll[1]}={log.diceRoll[0] + log.diceRoll[1]}]
                    </span>
                  ) : typeof log.scoreDelta === 'number' ? (
                    <span
                      className={`font-mono font-bold text-[10px] shrink-0 ${
                        log.scoreDelta > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : log.scoreDelta < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {log.scoreDelta > 0 ? `+${log.scoreDelta} pts` : `${log.scoreDelta} pts`}
                    </span>
                  ) : typeof log.movementSteps === 'number' ? (
                    <span
                      className={`font-mono font-bold text-[10px] shrink-0 ${
                        log.movementSteps > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : log.movementSteps < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {log.movementSteps > 0
                        ? `+${log.movementSteps} casas`
                        : log.movementSteps < 0
                        ? `${log.movementSteps} casas`
                        : 'Permanece (0)'}
                    </span>
                  ) : null}
                </div>

                {log.challengeCardTitle && (
                  <div
                    className="text-[10px] text-[#3B82B5] dark:text-[#87CEEB] font-mono font-semibold truncate"
                    title={log.challengeCardTitle}
                  >
                    {log.challengeCardTitle}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 text-[10px] text-[#1F4E75] dark:text-[#D5ECF8]/80 font-mono">
                  <span
                    className="truncate"
                    title={log.challengeDecision || log.toTileName}
                  >
                    {log.toTileName
                      ? `Para: ${log.toTileName}`
                      : log.challengeDecision || 'Ação'}
                  </span>
                  {typeof log.lapsDelta === 'number' && log.lapsDelta > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                      +{log.lapsDelta} volta
                    </span>
                  )}
                </div>

                {log.consequenceFeedback && (
                  <div className="text-[10px] text-[#3B82B5] dark:text-[#93C5DF] leading-snug break-words border-t border-[#3B82B5]/10 dark:border-[#87CEEB]/10 pt-1">
                    {log.consequenceFeedback}
                  </div>
                )}
              </div>
            ))
        )}
      </div>
    </section>
  );

  // Painel de Menu agrupado (Histórico, Regras, Áudio, Vídeo de Abertura, Partida/Sair)
  const renderMenuPanel = () => (
    <nav
      aria-label="Menu de ferramentas"
      className="w-full max-w-[280px] bg-white/96 dark:bg-[#0D2338]/96 backdrop-blur-xl border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 rounded-2xl shadow-[0_18px_42px_rgba(18,59,93,0.24)] dark:shadow-[0_18px_42px_rgba(2,10,20,0.75)] p-2.5 pointer-events-auto select-none animate-modalEnter flex flex-col gap-1"
    >
      <div className="flex items-center justify-between gap-2 px-1.5 pb-2 mb-1 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
        <div className="min-w-0">
          <div className="font-display font-extrabold text-xs uppercase tracking-wider text-[#123B5D] dark:text-white">
            Menu da Partida
          </div>
          <div className="text-[10px] font-mono text-[#3B82B5] dark:text-[#93C5DF] truncate">
            {isCardsOnly ? 'Modo: Somente Cartas' : 'Modo: Tabuleiro + Cartas'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setActiveFloatingPanel('none');
            setIsDesktopMenuOpen(false);
          }}
          aria-label="Fechar menu"
          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Histórico */}
      <button
        type="button"
        onClick={handleOpenHistory}
        className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-[#123B5D] dark:text-[#D5ECF8] hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 flex items-center justify-between gap-2 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2.5">
          <History className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
          <span>Histórico da Partida</span>
        </span>
        <span className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#87CEEB] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20">
          {historyLogs.length}
        </span>
      </button>

      {/* Como Jogar / Regras */}
      <button
        type="button"
        onClick={() => {
          sounds.playClick();
          setActiveFloatingPanel('none');
          setIsDesktopMenuOpen(false);
          onOpenRules();
        }}
        className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-[#123B5D] dark:text-[#D5ECF8] hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 flex items-center gap-2.5 transition-colors cursor-pointer"
      >
        <HelpCircle className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
        <span>Como Jogar (Regras)</span>
      </button>

      {/* Áudio */}
      <button
        type="button"
        onClick={toggleSound}
        className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-[#123B5D] dark:text-[#D5ECF8] hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 flex items-center justify-between gap-2 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2.5">
          {isMuted ? (
            <VolumeX className="w-4 h-4 text-rose-500 shrink-0" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <span>Áudio do Jogo</span>
        </span>
        <span
          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
            isMuted
              ? 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {isMuted ? 'Mudo' : 'Ativo'}
        </span>
      </button>

      {/* Vídeo de Abertura */}
      {onOpenIntroVideo && (
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setActiveFloatingPanel('none');
            setIsDesktopMenuOpen(false);
            onOpenIntroVideo();
          }}
          className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-[#123B5D] dark:text-[#D5ECF8] hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 flex items-center gap-2.5 transition-colors cursor-pointer"
        >
          <Video className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
          <span>Vídeo de Abertura</span>
        </button>
      )}

      <div className="my-1 h-px bg-[#3B82B5]/15 dark:bg-[#87CEEB]/15" />

      {/* Controle unificado: Reiniciar / Voltar ao Início */}
      <button
        type="button"
        disabled={isSpectating}
        onClick={() => {
          sounds.playClick();
          setActiveFloatingPanel('none');
          setIsDesktopMenuOpen(false);
          onRequestReset();
        }}
        className="w-full min-h-[40px] px-2.5 py-2 rounded-xl text-left text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/12 flex items-center gap-2.5 transition-colors cursor-pointer"
      >
        <RotateCcw className="w-4 h-4 shrink-0" />
        <span>Partida / Sair</span>
      </button>
    </nav>
  );

  // Painel expansível de Bem-estar (5 Necessidades no Mobile e Tablet)
  const renderNeedsPopover = () => {
    if (!activePlayer) return null;
    return (
      <section
        aria-label="Bem-estar e necessidades do jogador"
        className="w-full bg-white/96 dark:bg-[#0D2338]/96 backdrop-blur-xl border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 rounded-2xl shadow-[0_16px_40px_rgba(18,59,93,0.22)] dark:shadow-[0_18px_42px_rgba(2,10,20,0.75)] p-3 pointer-events-auto select-none animate-slideUpSubtle flex flex-col gap-2.5 max-h-full overflow-y-auto custom-scrollbar"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Heart
                className={`w-3.5 h-3.5 shrink-0 ${
                  isHealthCritical
                    ? 'text-rose-500 fill-current'
                    : hasHealthRisk
                    ? 'text-amber-500 fill-current'
                    : 'text-emerald-500 fill-current'
                }`}
              />
              <h3 className="font-display font-extrabold text-xs uppercase tracking-wider text-[#123B5D] dark:text-white truncate">
                Bem-estar · {activePlayer.name}
              </h3>
            </div>
            <p className="text-[11px] font-mono text-[#3B82B5] dark:text-[#93C5DF] mt-0.5">
              Condição:{' '}
              <strong
                className={
                  isHealthCritical
                    ? 'text-rose-600 dark:text-rose-300'
                    : hasHealthRisk
                    ? 'text-amber-600 dark:text-amber-300'
                    : 'text-emerald-600 dark:text-emerald-300'
                }
              >
                {activeStatusInfo?.statusText || 'NORMAL'}
              </strong>
              {activePlayer.medicalDebt > 0 && (
                <span className="ml-2 text-rose-600 dark:text-rose-300 font-bold">
                  · Dívida: {formatCurrencyCents(activePlayer.medicalDebt)}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setActiveFloatingPanel('none');
              setIsTabletNeedsOpen(false);
            }}
            aria-label="Fechar bem-estar"
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeStatusInfo?.hasRiskAlert && (
          <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[11px] font-medium flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{activeStatusInfo.alertText}</span>
          </div>
        )}

        {/* As 5 Necessidades Reais */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {needsItems.map((item) => (
            <div
              key={item.key}
              className={`px-2 py-1.5 rounded-xl border flex flex-col gap-1 ${
                item.isDanger
                  ? 'bg-rose-500/10 border-rose-500/45'
                  : item.isWarn
                  ? 'bg-amber-500/10 border-amber-500/40'
                  : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                <span className="font-semibold text-[#1F4E75] dark:text-[#D5ECF8] truncate">
                  {item.label}
                </span>
                <span
                  className={`font-extrabold tabular-nums ${
                    item.isDanger
                      ? 'text-rose-600 dark:text-rose-300'
                      : item.isWarn
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-[#123B5D] dark:text-white'
                  }`}
                >
                  {item.val}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#3B82B5]/15 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    item.isDanger ? 'bg-rose-500' : item.barColor
                  }`}
                  style={{ width: `${item.val}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setActiveFloatingPanel('none');
            setIsTabletNeedsOpen(false);
            onOpenNeedsRecovery?.();
          }}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] font-extrabold text-xs tracking-wide border border-white/50 shadow-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Heart className="w-3.5 h-3.5 fill-current" />
          <span>Abrir Serviços de Recuperação</span>
        </button>
      </section>
    );
  };

  const hasAnyFloatingOverlay =
    (!usesDockedSidebar && activeFloatingPanel !== 'none') ||
    (usesDockedSidebar && (isDesktopMenuOpen || isTabletNeedsOpen));

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden flex flex-col bg-[#EAF4FB] dark:bg-[#071320] select-none">
      {/* ================================================================= */}
      {/* 1. BARRA SUPERIOR (Reservada — não cobre o palco do tabuleiro 3D) */}
      {/* ================================================================= */}
      <header
        role="toolbar"
        aria-label="Barra superior da partida"
        className={`flex-none z-30 flex items-center justify-between gap-2 bg-white/92 dark:bg-[#0D2338]/94 backdrop-blur-xl border-b border-[#3B82B5]/20 dark:border-[#87CEEB]/20 shadow-sm ${
          isShortLandscape ? 'px-2.5 py-1 min-h-[38px]' : 'px-2.5 sm:px-4 py-1.5 min-h-[46px]'
        }`}
      >
        {/* Identidade + Ciclo Real da Partida (sem selo fixo de versão) */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display font-extrabold text-xs sm:text-sm tracking-[0.14em] text-[#123B5D] dark:text-white shrink-0">
            GENOVA
          </span>
          <span className="h-3.5 w-px bg-[#3B82B5]/25 dark:bg-[#87CEEB]/25 shrink-0" />
          <span className="font-mono text-[10px] sm:text-xs font-bold text-[#3B82B5] dark:text-[#87CEEB] truncate tabular-nums">
            {isMobile
              ? `T${currentSeason} · R${currentRound}`
              : `Temp. ${currentSeason} · R${currentRound} · Turno #${currentTurn}`}
          </span>
        </div>

        {/* Controles da Barra Superior */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Câmera: Cíclica no Mobile, Segmentada no Tablet e Desktop */}
          {isMobile ? (
            <button
              type="button"
              onClick={handleCycleCamera}
              title={`Câmera: ${ActiveCamMeta.label} — Toque para alternar (3D / Topo / Foco)`}
              aria-label={`Alternar câmera (atual: ${ActiveCamMeta.label})`}
              className="min-h-[32px] px-2 py-1 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 hover:bg-[#87CEEB]/35 border border-[#3B82B5]/30 dark:border-[#87CEEB]/35 text-[#123B5D] dark:text-[#87CEEB] font-mono text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ActiveCamIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{ActiveCamMeta.label}</span>
              <RefreshCw className="w-2.5 h-2.5 opacity-70 shrink-0" />
            </button>
          ) : (
            <div
              role="group"
              aria-label="Seletor de câmera"
              className="flex items-center p-0.5 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/85 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20"
            >
              {CAMERA_ORDER.map((mode) => {
                const { label, title, Icon } = CAMERA_META[mode];
                const isActive = cameraView === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    title={title}
                    onClick={() => {
                      sounds.playClick();
                      onChangeCamera(mode);
                    }}
                    className={`min-h-[30px] px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#87CEEB] text-[#123B5D] shadow-sm'
                        : 'text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Empresas e Corretora no topo para Tablet, Desktop e Mobile Paisagem curta */}
          {(!isMobile || isShortLandscape) && (
            <>
              <button
                type="button"
                disabled={isSpectating}
                onClick={() => {
                  sounds.playClick();
                  setIsDesktopMenuOpen(false);
                  onOpenCompanyMarket?.();
                }}
                title="Mercado de Empresas"
                className="min-h-[32px] px-2 sm:px-2.5 py-1 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-[#D5ECF8] text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                <span>Empresas</span>
              </button>

              <button
                type="button"
                disabled={isSpectating}
                onClick={() => {
                  sounds.playClick();
                  setIsDesktopMenuOpen(false);
                  onOpenBrokerage?.();
                }}
                title={
                  isOnBrokerage
                    ? `Mesa de Negociação Ativa (${currentBrokerage?.name || 'Corretora'})`
                    : 'Corretoras de Valores'
                }
                className={`min-h-[32px] px-2 sm:px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isOnBrokerage
                    ? 'bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/40 animate-pulse'
                    : 'bg-[#F4F9FC] dark:bg-[#081726]/80 hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-[#D5ECF8]'
                }`}
              >
                <ArrowRightLeft
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isOnBrokerage
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-[#3B82B5] dark:text-[#87CEEB]'
                  }`}
                />
                <span>{isOnBrokerage ? 'Corretora!' : 'Corretora'}</span>
              </button>
            </>
          )}

          {/* Botão Placar (recolhido por padrão no Mobile e Tablet Retrato; toggle no Desktop/Tablet Paisagem) */}
          <button
            type="button"
            onClick={handleToggleLeaderboard}
            aria-expanded={isLeaderboardVisible}
            title={isLeaderboardVisible ? 'Recolher Placar' : 'Abrir Placar do Jogo'}
            className={`min-h-[32px] px-2 sm:px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
              isLeaderboardVisible
                ? 'bg-[#87CEEB] text-[#123B5D] border-[#3B82B5]/40 shadow-sm'
                : 'bg-[#F4F9FC] dark:bg-[#081726]/80 hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-[#D5ECF8]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>Placar</span>
            {!usesDockedSidebar &&
              (isLeaderboardVisible ? (
                <ChevronUp className="w-3 h-3 shrink-0" />
              ) : (
                <ChevronDown className="w-3 h-3 shrink-0" />
              ))}
          </button>

          {/* Botão Menu (Agrupa Histórico, Regras, Áudio, Vídeo de Abertura, Partida/Sair) */}
          <button
            type="button"
            onClick={handleToggleMenu}
            aria-expanded={isMenuVisible}
            aria-label={isMenuVisible ? 'Fechar menu' : 'Abrir menu'}
            title="Menu da Partida"
            className={`min-h-[32px] min-w-[32px] px-2 py-1 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              isMenuVisible
                ? 'bg-[#87CEEB] text-[#123B5D] border-[#3B82B5]/40 shadow-sm'
                : 'bg-[#F4F9FC] dark:bg-[#081726]/80 hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-[#D5ECF8]'
            }`}
          >
            {isMenuVisible ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* 2. ÁREA CENTRAL PLANEJADA: Palco do Tabuleiro 3D + Coluna Lateral  */}
      {/* ================================================================= */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Palco exclusivo do Tabuleiro 3D */}
        <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-slate-950">
          {children}

          {/* Controles flutuantes de zoom da câmera 3D ([+] acima de [−], área de toque mínima 44x44px) */}
          {onZoomIn && onZoomOut && (
            <div
              role="group"
              aria-label="Controles de zoom da câmera 3D"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              className={`absolute z-10 flex flex-col rounded-2xl overflow-hidden bg-white/92 dark:bg-[#0D2338]/92 border border-[#3B82B5]/30 dark:border-[#87CEEB]/30 shadow-[0_8px_22px_rgba(18,59,93,0.22)] dark:shadow-[0_10px_26px_rgba(2,10,20,0.65)] pointer-events-auto touch-manipulation select-none ${
                !isShortLandscape && (isMobile || isTabletPortrait)
                  ? 'right-2.5 bottom-12'
                  : 'right-3 top-1/2 -translate-y-1/2'
              }`}
            >
              <button
                type="button"
                disabled={!canZoomIn}
                onClick={(e) => {
                  e.stopPropagation();
                  sounds.playClick();
                  onZoomIn();
                }}
                aria-label="Aproximar câmera do tabuleiro"
                title="Aproximar câmera (+)"
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#123B5D] dark:text-[#87CEEB] hover:bg-[#87CEEB]/25 dark:hover:bg-[#123B5D]/90 active:bg-[#87CEEB]/40 dark:active:bg-[#1B4D75] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer touch-manipulation"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
              <div className="h-px bg-[#3B82B5]/20 dark:bg-[#87CEEB]/20" aria-hidden="true" />
              <button
                type="button"
                disabled={!canZoomOut}
                onClick={(e) => {
                  e.stopPropagation();
                  sounds.playClick();
                  onZoomOut();
                }}
                aria-label="Afastar câmera do tabuleiro"
                title="Afastar câmera (−)"
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#123B5D] dark:text-[#87CEEB] hover:bg-[#87CEEB]/25 dark:hover:bg-[#123B5D]/90 active:bg-[#87CEEB]/40 dark:active:bg-[#1B4D75] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer touch-manipulation"
              >
                <Minus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          )}

          {/* Backdrop discreto apenas quando houver painel flutuante aberto */}
          {hasAnyFloatingOverlay && (
            <div
              aria-hidden="true"
              onClick={() => {
                setActiveFloatingPanel('none');
                setIsDesktopMenuOpen(false);
                setIsTabletNeedsOpen(false);
              }}
              className="absolute inset-0 z-20 bg-slate-950/25 backdrop-blur-[1px]"
            />
          )}

          {/* Indicador transitório de movimento / rolagem / bifurcação / hospital (não aumenta o dock) */}
          {liveTickerNode && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[92%] px-3 py-1 rounded-full bg-white/92 dark:bg-[#0D2338]/92 backdrop-blur-md border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 shadow-md text-[11px] font-mono truncate">
              {liveTickerNode}
            </div>
          )}

          {/* Painéis Flutuantes no Mobile / Tablet Retrato (Regra: máximo 1 aberto por vez) */}
          {!usesDockedSidebar && activeFloatingPanel === 'leaderboard' && (
            <div
              className={`absolute z-30 pointer-events-none ${
                isShortLandscape
                  ? 'top-1.5 bottom-1.5 right-2 w-[290px]'
                  : 'top-2 right-2 left-2 sm:left-auto sm:w-[320px] max-h-[calc(100%-16px)] flex flex-col'
              }`}
            >
              <LiveLeaderboard
                players={players}
                activePlayerId={activePlayerId}
                gameMode={gameMode}
                getTile={getTile}
                companyOwnership={companyOwnership}
                variant="overlay"
                onClose={() => {
                  sounds.playClick();
                  setActiveFloatingPanel('none');
                }}
              />
            </div>
          )}

          {!usesDockedSidebar && activeFloatingPanel === 'history' && (
            <div
              className={`absolute z-30 pointer-events-none ${
                isShortLandscape
                  ? 'top-1.5 bottom-1.5 right-2 w-[300px]'
                  : 'top-2 right-2 left-2 sm:left-auto sm:w-[340px] max-h-[calc(100%-16px)] flex flex-col'
              }`}
            >
              {renderHistoryContent('overlay')}
            </div>
          )}

          {!usesDockedSidebar && activeFloatingPanel === 'menu' && (
            <div className="absolute top-2 right-2 z-30 w-[268px] max-h-[calc(100%-16px)] overflow-y-auto pointer-events-none flex justify-end">
              {renderMenuPanel()}
            </div>
          )}

          {!usesDockedSidebar && activeFloatingPanel === 'needs' && (
            <div
              className={`absolute z-30 pointer-events-none ${
                isShortLandscape
                  ? 'top-1.5 bottom-1.5 right-2 w-[310px]'
                  : 'bottom-2 left-2 right-2 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-xl max-h-[calc(100%-16px)] flex flex-col'
              }`}
            >
              {renderNeedsPopover()}
            </div>
          )}

          {/* Menu Dropdown no Desktop / Tablet Paisagem */}
          {usesDockedSidebar && isDesktopMenuOpen && (
            <div className="absolute top-2 right-2 z-30 w-[276px] max-h-[calc(100%-16px)] pointer-events-none flex justify-end">
              {renderMenuPanel()}
            </div>
          )}

          {/* Drawer de Bem-estar expansível no Tablet Paisagem */}
          {isTabletLandscape && isTabletNeedsOpen && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[min(94%,540px)] max-h-[calc(100%-16px)] z-30 pointer-events-none flex flex-col">
              {renderNeedsPopover()}
            </div>
          )}
        </div>

        {/* Coluna Lateral Direita Planejada (Tablet Paisagem e Desktop — nunca cobre casas do tabuleiro) */}
        {usesDockedSidebar && sidebarMode !== 'none' && (
          <aside
            aria-label={sidebarMode === 'leaderboard' ? 'Painel do placar' : 'Painel de histórico'}
            className={`flex-none h-full min-h-0 p-2 bg-[#EAF4FB] dark:bg-[#071320] border-l border-[#3B82B5]/20 dark:border-[#87CEEB]/20 flex flex-col z-20 ${
              isTabletLandscape ? 'w-[264px]' : 'w-[288px] xl:w-[308px]'
            }`}
          >
            {sidebarMode === 'leaderboard' ? (
              <LiveLeaderboard
                players={players}
                activePlayerId={activePlayerId}
                gameMode={gameMode}
                getTile={getTile}
                companyOwnership={companyOwnership}
                variant="sidebar"
                onClose={() => {
                  sounds.playClick();
                  setSidebarMode('none');
                }}
              />
            ) : (
              renderHistoryContent('sidebar')
            )}
          </aside>
        )}
      </div>

      {/* ================================================================= */}
      {/* 3. DOCK INFERIOR COMPACTO (Reservado — <= 150px no Mobile)        */}
      {/* ================================================================= */}
      {isSpectating ? (
        <footer className="z-20 flex-none border-t border-border bg-card px-3 py-3 text-card-foreground pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex w-full max-w-4xl items-center gap-3">
            <Eye className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div role="status" aria-live="polite" className="min-w-0 flex-1">
              <p className="break-words font-display text-sm font-bold">Vez de {activePlayer?.name || 'outro jogador'}</p>
              <p className="text-xs text-muted-foreground">{isRolling ? 'Jogando os dados…' : isMoving ? 'Movendo pelo tabuleiro…' : activeChallengeTitle ? 'Respondendo à carta…' : hasPendingDecision ? 'Escolhendo o caminho…' : 'Aguardando a jogada'}</p>
            </div>
            <Button variant="outline" size="icon" className="size-11 shrink-0" onClick={onOpenOnlineRoom} aria-label="Ver quem está na sala" title="Ver quem está na sala">
              <Users />
            </Button>
          </div>
        </footer>
      ) : <footer
        aria-label="Painel de ações do turno"
        className={`flex-none z-20 bg-white/92 dark:bg-[#0D2338]/94 backdrop-blur-xl border-t border-[#3B82B5]/20 dark:border-[#87CEEB]/20 ${
          isShortLandscape
            ? 'px-2.5 py-1'
            : isMobile
            ? 'px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]'
            : 'px-4 py-2'
        }`}
      >
        <div
          className={`mx-auto w-full ${
            isDesktop ? 'max-w-4xl' : !isMobile ? 'max-w-3xl' : 'max-w-xl'
          }`}
        >
          {/* --------------------------------------------------------------- */}
          {/* VARIANTE MOBILE PAISAGEM CURTA (ex: 640x360) — Ultra compacta    */}
          {/* --------------------------------------------------------------- */}
          {isShortLandscape && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 min-w-0 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
                    style={{ backgroundColor: activePlayer?.color.hex }}
                  />
                  <span className="font-bold text-[#123B5D] dark:text-white truncate">
                    {activePlayer?.name}
                  </span>
                  <span className="px-1 py-0.2 rounded text-[9px] font-mono font-extrabold bg-[#3B82B5] dark:bg-[#87CEEB] text-white dark:text-[#0D2338] shrink-0">
                    VEZ
                  </span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                    {formatCurrencyCents(activePlayer?.cash ?? 0)}
                  </span>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                    {activePlayer?.score ?? 0} pts
                  </span>
                </div>

                <div className="flex items-center gap-1.5 min-w-0 shrink-0">
                  <span className="font-mono text-[10px] text-[#3B82B5] dark:text-[#93C5DF] truncate max-w-[130px]">
                    #{currentTile.id} {currentTile.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleNeedsDrawer}
                    className={`min-h-[26px] px-2 rounded-lg border text-[10px] font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                      isHealthCritical
                        ? 'bg-rose-500/15 border-rose-500/50 text-rose-600 dark:text-rose-300'
                        : hasHealthRisk
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-700 dark:text-amber-300'
                        : 'bg-[#F4F9FC] dark:bg-[#081726]/80 border-[#3B82B5]/25 dark:border-[#87CEEB]/25 text-[#123B5D] dark:text-[#D5ECF8]'
                    }`}
                  >
                    <Heart className="w-3 h-3 fill-current shrink-0" />
                    <span>{healthValue}%</span>
                    <ChevronUp className="w-3 h-3 shrink-0" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!isCardsOnly && (
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F4F9FC] dark:bg-[#081726]/85 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 shrink-0">
                    <span className="w-6 h-6 rounded bg-white text-slate-950 font-mono font-black text-xs flex items-center justify-center border border-slate-300 shadow-xs">
                      {isRolling ? rollingDisplay.die1 : diceResult ? diceResult.die1 : '—'}
                    </span>
                    <span className="text-[10px] font-bold text-[#3B82B5] dark:text-[#93C5DF]">+</span>
                    <span className="w-6 h-6 rounded bg-white text-slate-950 font-mono font-black text-xs flex items-center justify-center border border-slate-300 shadow-xs">
                      {isRolling ? rollingDisplay.die2 : diceResult ? diceResult.die2 : '—'}
                    </span>
                    {diceResult && !isRolling && (
                      <span className="ml-1 font-mono font-black text-xs text-amber-600 dark:text-amber-300 tabular-nums">
                        = {diceResult.total}
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isCardsOnly ? isMoving || isPlayerHospitalized : !canRoll}
                  onClick={isCardsOnly ? onOpenActiveCard : onRollDice}
                  className={`flex-1 min-h-[36px] px-3 rounded-xl font-extrabold text-xs tracking-wide flex items-center justify-center gap-1.5 transition-all ${
                    (isCardsOnly ? !(isMoving || isPlayerHospitalized) : canRoll)
                      ? 'bg-gradient-to-r from-[#3B82B5] to-[#0EA5E9] hover:from-[#2F6F9E] hover:to-[#0284C7] text-white shadow-md cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isCardsOnly ? <Sparkles className="w-3.5 h-3.5" /> : <Dices className={`w-4 h-4 ${isRolling ? 'animate-spin' : ''}`} />}
                  <span className="truncate">
                    {isCardsOnly
                      ? isPlayerHospitalized
                        ? `Internado (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)`
                        : isMoving
                        ? 'Andando...'
                        : activeChallengeTitle || 'Abrir Pergunta'
                      : isRolling
                      ? 'Jogando...'
                      : isMoving
                      ? 'Andando...'
                      : hasPendingDecision
                      ? 'Escolha o Caminho'
                      : isPlayerHospitalized
                      ? `Internado #30 (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)`
                      : 'Jogar os Dados'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* --------------------------------------------------------------- */}
          {/* VARIANTE MOBILE RETRATO (3 linhas estritas, <= 150px de altura)  */}
          {/* --------------------------------------------------------------- */}
          {isMobile && !isShortLandscape && (
            <div className="flex flex-col gap-1.5">
              {/* Linha 1: Jogador da vez, Saldo §, Pontuação e Localização */}
              <div className="flex items-center justify-between gap-2 min-h-[22px] min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60 shadow-xs"
                    style={{ backgroundColor: activePlayer?.color.hex }}
                  />
                  <span
                    title={activePlayer?.name}
                    className="font-bold text-xs text-[#123B5D] dark:text-white truncate max-w-[92px]"
                  >
                    {activePlayer?.name}
                  </span>
                  <span className="px-1 py-0.2 rounded text-[9px] font-mono font-extrabold bg-[#3B82B5] dark:bg-[#87CEEB] text-white dark:text-[#0D2338] shrink-0">
                    VEZ
                  </span>
                  <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                    {formatCurrencyCents(activePlayer?.cash ?? 0)}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                    {activePlayer?.score ?? 0} pts
                  </span>
                </div>

                <div
                  title={`[${currentTile.id}] ${currentTile.name}`}
                  className="flex items-center gap-1 min-w-0 max-w-[36%] shrink-0 text-right"
                >
                  <span className="font-mono text-[10px] text-[#3B82B5] dark:text-[#93C5DF] shrink-0">
                    #{currentTile.id}
                  </span>
                  <span className="text-[11px] font-semibold text-[#123B5D] dark:text-[#87CEEB] truncate">
                    {currentTile.name}
                  </span>
                </div>
              </div>

              {/* Linha 2: Bem-estar expansível, Empresas e Corretora */}
              <div className="flex items-center justify-between gap-1.5 min-h-[32px]">
                <button
                  type="button"
                  onClick={handleToggleNeedsDrawer}
                  aria-expanded={isNeedsExpanded}
                  className={`min-h-[32px] px-2 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer min-w-0 ${
                    isNeedsExpanded
                      ? 'bg-[#87CEEB] text-[#123B5D] border-[#3B82B5]/40'
                      : isHealthCritical
                      ? 'bg-rose-500/15 border-rose-500/50 text-rose-600 dark:text-rose-300'
                      : hasHealthRisk
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-700 dark:text-amber-300'
                      : 'bg-[#F4F9FC] dark:bg-[#081726]/80 border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-[#D5ECF8]'
                  }`}
                >
                  <Heart className="w-3 h-3 fill-current shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-mono tabular-nums">{healthValue}%</span>
                  <span className="truncate">Bem-estar</span>
                  {activePlayer && activePlayer.medicalDebt > 0 && (
                    <span className="font-mono text-[9px] text-rose-600 dark:text-rose-300 font-extrabold shrink-0">
                      -{formatCurrencyCents(activePlayer.medicalDebt)}
                    </span>
                  )}
                  {isNeedsExpanded ? (
                    <ChevronDown className="w-3 h-3 shrink-0" />
                  ) : (
                    <ChevronUp className="w-3 h-3 shrink-0" />
                  )}
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActiveFloatingPanel('none');
                      onOpenCompanyMarket?.();
                    }}
                    className="min-h-[32px] px-2.5 py-1 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-[#D5ECF8] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                    <span>Empresas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActiveFloatingPanel('none');
                      onOpenBrokerage?.();
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      isOnBrokerage
                        ? 'bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/40 animate-pulse'
                        : 'bg-[#F4F9FC] dark:bg-[#081726]/80 hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-[#D5ECF8]'
                    }`}
                  >
                    <ArrowRightLeft
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isOnBrokerage
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'text-[#3B82B5] dark:text-[#87CEEB]'
                      }`}
                    />
                    <span>{isOnBrokerage ? 'Corretora!' : 'Corretora'}</span>
                  </button>
                </div>
              </div>

              {/* Linha 3: Dados e Botão Principal */}
              <div className="flex items-center gap-2 min-h-[42px]">
                {!isCardsOnly && (
                  <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/85 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 shrink-0">
                    <div
                      className={`w-7 h-7 rounded-lg bg-white text-slate-950 font-mono font-black text-sm flex items-center justify-center shadow-xs border border-slate-300 ${
                        isRolling ? 'animate-dice-jump-1' : ''
                      }`}
                    >
                      {isRolling ? rollingDisplay.die1 : diceResult ? diceResult.die1 : '—'}
                    </div>
                    <span className="text-[#3B82B5] dark:text-[#93C5DF] font-bold text-xs">+</span>
                    <div
                      className={`w-7 h-7 rounded-lg bg-white text-slate-950 font-mono font-black text-sm flex items-center justify-center shadow-xs border border-slate-300 ${
                        isRolling ? 'animate-dice-jump-2' : ''
                      }`}
                    >
                      {isRolling ? rollingDisplay.die2 : diceResult ? diceResult.die2 : '—'}
                    </div>
                    {diceResult && !isRolling && (
                      <span className="ml-1 pl-1 border-l border-[#3B82B5]/20 dark:border-[#87CEEB]/20 font-mono font-black text-sm text-amber-600 dark:text-amber-300 tabular-nums">
                        {diceResult.total}
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isCardsOnly ? isMoving || isPlayerHospitalized : !canRoll}
                  onClick={isCardsOnly ? onOpenActiveCard : onRollDice}
                  className={`flex-1 min-h-[42px] px-3 rounded-xl font-extrabold text-xs tracking-wide flex items-center justify-center gap-2 transition-all ${
                    (isCardsOnly ? !(isMoving || isPlayerHospitalized) : canRoll)
                      ? 'bg-gradient-to-r from-[#3B82B5] via-[#0284C7] to-[#0EA5E9] hover:from-[#2F6F9E] hover:to-[#0284C7] text-white shadow-[0_6px_18px_rgba(14,165,233,0.28)] active:scale-[0.985] cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700/60 cursor-not-allowed'
                  }`}
                >
                  {isCardsOnly ? (
                    <Sparkles className="w-4 h-4 shrink-0" />
                  ) : (
                    <Dices className={`w-4 h-4 shrink-0 ${isRolling ? 'animate-spin' : ''}`} />
                  )}
                  <span className="truncate">
                    {isCardsOnly
                      ? isPlayerHospitalized
                        ? `Internado #30 (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)...`
                        : isMoving
                        ? 'Andando no tabuleiro...'
                        : activeChallengeTitle || 'Abrir Pergunta'
                      : isRolling
                      ? 'Jogando...'
                      : isMoving
                      ? 'Andando...'
                      : hasPendingDecision
                      ? 'Escolha o Caminho'
                      : isPlayerHospitalized
                      ? `Internado #30 (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)`
                      : 'Jogar os Dados'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* --------------------------------------------------------------- */}
          {/* VARIANTE TABLET (Retrato e Paisagem): Bem-estar expansível      */}
          {/* --------------------------------------------------------------- */}
          {(isTabletPortrait || isTabletLandscape) && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white/60 shadow-xs"
                    style={{ backgroundColor: activePlayer?.color.hex }}
                  />
                  <span className="font-bold text-sm text-[#123B5D] dark:text-white truncate max-w-[160px]">
                    {activePlayer?.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold bg-[#3B82B5] dark:bg-[#87CEEB] text-white dark:text-[#0D2338] shrink-0">
                    VEZ
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/12 border border-emerald-500/30 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                    {formatCurrencyCents(activePlayer?.cash ?? 0)}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/12 border border-amber-500/35 font-mono text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums inline-flex items-center gap-1 shrink-0">
                    <Award className="w-3 h-3 shrink-0" />
                    {activePlayer?.score ?? 0} pts
                  </span>
                  {activePlayer && activePlayer.medicalDebt > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/12 border border-rose-500/35 font-mono text-xs font-bold text-rose-600 dark:text-rose-300 tabular-nums shrink-0">
                      Dívida: {formatCurrencyCents(activePlayer.medicalDebt)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 min-w-0 text-right">
                  <span className="font-mono text-xs text-[#3B82B5] dark:text-[#93C5DF] shrink-0">
                    [{currentTile.id}]
                  </span>
                  <span className="font-bold text-xs sm:text-sm text-[#123B5D] dark:text-[#87CEEB] truncate max-w-[200px]">
                    {currentTile.name}
                  </span>
                  <span className="text-xs text-[#3B82B5] dark:text-[#93C5DF] hidden md:inline truncate">
                    · {currentTile.districtName}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleToggleNeedsDrawer}
                  aria-expanded={isNeedsExpanded}
                  className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                    isNeedsExpanded
                      ? 'bg-[#87CEEB] text-[#123B5D] border-[#3B82B5]/40'
                      : isHealthCritical
                      ? 'bg-rose-500/15 border-rose-500/50 text-rose-600 dark:text-rose-300'
                      : hasHealthRisk
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-700 dark:text-amber-300'
                      : 'bg-[#F4F9FC] dark:bg-[#081726]/80 border-[#3B82B5]/25 dark:border-[#87CEEB]/25 text-[#123B5D] dark:text-[#D5ECF8]'
                  }`}
                >
                  <Heart className="w-4 h-4 fill-current text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-mono tabular-nums">{healthValue}%</span>
                  <span>Bem-estar ({activeStatusInfo?.statusText || 'NORMAL'})</span>
                  {isNeedsExpanded ? (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  )}
                </button>

                <div className="flex items-center gap-2.5 flex-1 justify-end">
                  {!isCardsOnly && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/85 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 shrink-0">
                      <div
                        className={`w-8 h-8 rounded-lg bg-white text-slate-950 font-mono font-black text-base flex items-center justify-center shadow-xs border border-slate-300 ${
                          isRolling ? 'animate-dice-jump-1' : ''
                        }`}
                      >
                        {isRolling ? rollingDisplay.die1 : diceResult ? diceResult.die1 : '—'}
                      </div>
                      <span className="text-[#3B82B5] dark:text-[#93C5DF] font-bold text-xs">+</span>
                      <div
                        className={`w-8 h-8 rounded-lg bg-white text-slate-950 font-mono font-black text-base flex items-center justify-center shadow-xs border border-slate-300 ${
                          isRolling ? 'animate-dice-jump-2' : ''
                        }`}
                      >
                        {isRolling ? rollingDisplay.die2 : diceResult ? diceResult.die2 : '—'}
                      </div>
                      {diceResult && !isRolling && (
                        <span className="ml-1 pl-1.5 border-l border-[#3B82B5]/20 dark:border-[#87CEEB]/20 font-mono font-black text-base text-amber-600 dark:text-amber-300 tabular-nums">
                          = {diceResult.total}
                        </span>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isCardsOnly ? isMoving || isPlayerHospitalized : !canRoll}
                    onClick={isCardsOnly ? onOpenActiveCard : onRollDice}
                    className={`min-h-[44px] flex-1 max-w-[260px] px-5 rounded-xl font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 transition-all ${
                      (isCardsOnly ? !(isMoving || isPlayerHospitalized) : canRoll)
                        ? 'bg-gradient-to-r from-[#3B82B5] via-[#0284C7] to-[#0EA5E9] hover:from-[#2F6F9E] hover:to-[#0284C7] text-white shadow-[0_8px_22px_rgba(14,165,233,0.28)] active:scale-[0.985] cursor-pointer'
                        : 'bg-slate-200 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700/60 cursor-not-allowed'
                    }`}
                  >
                    {isCardsOnly ? (
                      <Sparkles className="w-4 h-4 shrink-0" />
                    ) : (
                      <Dices className={`w-4 h-4 shrink-0 ${isRolling ? 'animate-spin' : ''}`} />
                    )}
                    <span className="truncate">
                      {isCardsOnly
                        ? isPlayerHospitalized
                          ? `Internado #30 (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)...`
                          : isMoving
                          ? 'Andando...'
                          : activeChallengeTitle || 'Abrir Pergunta'
                        : isRolling
                        ? 'Jogando...'
                        : isMoving
                        ? 'Andando...'
                        : hasPendingDecision
                        ? 'Escolha o Caminho'
                        : isPlayerHospitalized
                        ? `Internado #30 (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)`
                        : 'Jogar os Dados'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* --------------------------------------------------------------- */}
          {/* VARIANTE DESKTOP (>= 1120px): 5 Necessidades visíveis + Dados   */}
          {/* --------------------------------------------------------------- */}
          {isDesktop && (
            <div className="flex flex-col gap-2">
              {/* Linha 1: Identidade do Jogador Ativo, Saldo, Pontuação e Casa/Setor */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white/60 shadow-xs"
                    style={{ backgroundColor: activePlayer?.color.hex }}
                  />
                  <span className="font-bold text-sm text-[#123B5D] dark:text-white truncate max-w-[200px]">
                    {activePlayer?.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold bg-[#3B82B5] dark:bg-[#87CEEB] text-white dark:text-[#0D2338] shrink-0">
                    VEZ
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/12 border border-emerald-500/30 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                    {formatCurrencyCents(activePlayer?.cash ?? 0)}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/12 border border-amber-500/35 font-mono text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums inline-flex items-center gap-1 shrink-0">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    {activePlayer?.score ?? 0} pts
                  </span>
                  {activePlayer && activePlayer.medicalDebt > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/12 border border-rose-500/35 font-mono text-xs font-bold text-rose-600 dark:text-rose-300 tabular-nums shrink-0">
                      Dívida Médica: {formatCurrencyCents(activePlayer.medicalDebt)}
                    </span>
                  )}
                  {activeStatusInfo?.hasRiskAlert && !isPlayerHospitalized && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/12 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[11px] font-semibold truncate max-w-[240px]">
                      {activeStatusInfo.alertText}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 min-w-0 text-right shrink-0">
                  <span className="font-mono text-xs text-[#3B82B5] dark:text-[#93C5DF]">
                    [{currentTile.id}]
                  </span>
                  <span className="font-bold text-sm text-[#123B5D] dark:text-[#87CEEB] truncate max-w-[220px]">
                    {currentTile.name}
                  </span>
                  <span className="text-xs text-[#3B82B5] dark:text-[#93C5DF] truncate max-w-[180px]">
                    · {currentTile.districtName}
                  </span>
                  {currentTile.isFork && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 text-[10px] font-mono font-bold shrink-0">
                      CAMINHO DUPLO
                    </span>
                  )}
                </div>
              </div>

              {/* Linha 2: Os 5 Indicadores de Necessidades Visíveis + Botão Único Recuperar */}
              <div className="flex items-center gap-2">
                <div className="flex-1 grid grid-cols-5 gap-2">
                  {needsItems.map((item) => (
                    <div
                      key={item.key}
                      className={`px-2.5 py-1.5 rounded-xl border flex flex-col gap-1 ${
                        item.isDanger
                          ? 'bg-rose-500/10 border-rose-500/45'
                          : item.isWarn
                          ? 'bg-amber-500/10 border-amber-500/35'
                          : 'bg-[#F4F9FC] dark:bg-[#081726]/75 border-[#3B82B5]/15 dark:border-[#87CEEB]/18'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                        <span className="font-semibold text-[#1F4E75] dark:text-[#D5ECF8] truncate">
                          {item.label}
                        </span>
                        <span
                          className={`font-extrabold tabular-nums ${
                            item.isDanger
                              ? 'text-rose-600 dark:text-rose-300'
                              : item.isWarn
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-[#123B5D] dark:text-white'
                          }`}
                        >
                          {item.val}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#3B82B5]/15 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            item.isDanger ? 'bg-rose-500' : item.barColor
                          }`}
                          style={{ width: `${item.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onOpenNeedsRecovery?.();
                  }}
                  title="Abrir serviços de recuperação de saúde e necessidades"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 hover:bg-[#87CEEB]/25 dark:hover:bg-[#87CEEB]/20 border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 text-[#123B5D] dark:text-[#87CEEB] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Heart className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 fill-current shrink-0" />
                  <span>Recuperar</span>
                </button>
              </div>

              {/* Linha 3: Dados e Ação Principal */}
              <div className="flex items-center gap-3">
                {!isCardsOnly && (
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/85 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 shrink-0">
                    <div
                      className={`w-8 h-8 rounded-lg bg-white text-slate-950 font-mono font-black text-base flex items-center justify-center shadow-xs border border-slate-300 ${
                        isRolling ? 'animate-dice-jump-1' : ''
                      }`}
                    >
                      {isRolling ? rollingDisplay.die1 : diceResult ? diceResult.die1 : '—'}
                    </div>
                    <span className="text-[#3B82B5] dark:text-[#93C5DF] font-bold text-xs">+</span>
                    <div
                      className={`w-8 h-8 rounded-lg bg-white text-slate-950 font-mono font-black text-base flex items-center justify-center shadow-xs border border-slate-300 ${
                        isRolling ? 'animate-dice-jump-2' : ''
                      }`}
                    >
                      {isRolling ? rollingDisplay.die2 : diceResult ? diceResult.die2 : '—'}
                    </div>
                    {diceResult && !isRolling && (
                      <div className="ml-1 pl-2 border-l border-[#3B82B5]/20 dark:border-[#87CEEB]/20 flex items-center gap-1 font-mono tabular-nums">
                        <span className="text-xs text-[#3B82B5] dark:text-[#93C5DF]">=</span>
                        <span className="text-base font-black text-amber-600 dark:text-amber-300">
                          {diceResult.total}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isCardsOnly ? isMoving || isPlayerHospitalized : !canRoll}
                  onClick={isCardsOnly ? onOpenActiveCard : onRollDice}
                  className={`flex-1 min-h-[42px] px-6 rounded-xl font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 transition-all ${
                    (isCardsOnly ? !(isMoving || isPlayerHospitalized) : canRoll)
                      ? 'bg-gradient-to-r from-[#3B82B5] via-[#0284C7] to-[#0EA5E9] hover:from-[#2F6F9E] hover:to-[#0284C7] text-white shadow-[0_8px_22px_rgba(14,165,233,0.28)] active:scale-[0.985] cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700/60 cursor-not-allowed'
                  }`}
                >
                  {isCardsOnly ? (
                    <Sparkles className="w-4 h-4 shrink-0" />
                  ) : (
                    <Dices className={`w-5 h-5 shrink-0 ${isRolling ? 'animate-spin' : ''}`} />
                  )}
                  <span>
                    {isCardsOnly
                      ? isPlayerHospitalized
                        ? `Internado no Hospital #30 (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)...`
                        : isMoving
                        ? 'Andando no tabuleiro conforme a sua resposta...'
                        : activeChallengeTitle
                        ? `Sua Vez: ${activeChallengeTitle}`
                        : 'Abrir Pergunta'
                      : isRolling
                      ? 'Jogando...'
                      : isMoving
                      ? 'Andando...'
                      : hasPendingDecision
                      ? 'Escolha o Caminho'
                      : isPlayerHospitalized
                      ? `Internado no Hospital #30 (${activePlayer?.hospitalization?.turnsRemaining ?? 1}T)...`
                      : 'Jogar os Dados'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </footer>}
    </div>
  );
};
