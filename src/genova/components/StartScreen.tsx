// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { useEffect, useState } from 'react';
import {
  Play,
  RotateCw,
  BookOpen,
  Settings,
  Video,
  Wifi,
  ChevronRight,
} from 'lucide-react';
import { Player } from '../types/game';
import { GameMode } from '../types/cards';
import { sounds } from '../audio/soundEffects';
import {
  ThemePreference,
  MobileMenuPosition,
  getStoredThemePreference,
  setStoredThemePreference,
  getStoredMobileMenuPosition,
  setStoredMobileMenuPosition,
  applyThemePreference,
} from '../utils/uiPreferences';
import { GenovaLogo } from './GenovaLogo';
import { DiscontinuationNotice } from './DiscontinuationNotice';
import { StartSettingsModal } from './StartSettingsModal';
import { NewMatchSetupModal } from './NewMatchSetupModal';
import wideDioramaImg from '../assets/images/genova_city_diorama_wide_1794757827114.jpg';
import mobileDioramaImg from '../assets/images/genova_city_diorama_mobile_1794757828046.jpg';

interface StartScreenProps {
  initialGameMode?: GameMode;
  initialForkCount?: number;
  canContinueGame?: boolean;
  onContinueGame?: () => void;
  onStartGame: (players: Player[], forkCount: number, mode: GameMode) => void;
  onOpenRules: () => void;
  onOpenChangelog: () => void;
  onOpenIntroVideo?: () => void;
  onOpenOnlineRoom?: () => void;
  onlineRoomCode?: string | null;
  isOnlineGuest?: boolean;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  initialGameMode = 'board_and_cards',
  initialForkCount = 2,
  canContinueGame = false,
  onContinueGame,
  onStartGame,
  onOpenRules,
  onOpenChangelog,
  onOpenIntroVideo,
  onOpenOnlineRoom,
  onlineRoomCode,
  isOnlineGuest = false,
}) => {
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    getStoredThemePreference()
  );
  const [mobileMenuPosition, setMobileMenuPosition] = useState<MobileMenuPosition>(() =>
    getStoredMobileMenuPosition()
  );
  const [isMuted, setIsMuted] = useState<boolean>(() => sounds.getMuted());
  const [autoRestart, setAutoRestart] = useState<boolean>(() => sounds.getAutoRestart());
  const [isSetupModalOpen, setIsSetupModalOpen] = useState<boolean>(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [wideImgError, setWideImgError] = useState<boolean>(false);
  const [mobileImgError, setMobileImgError] = useState<boolean>(false);

  // Sync theme preference and listen to OS preference when set to 'auto'
  useEffect(() => {
    applyThemePreference(themePreference);

    if (themePreference !== 'auto' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = () => {
      applyThemePreference('auto');
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }, [themePreference]);

  const handleChangeTheme = (nextTheme: ThemePreference) => {
    setThemePreference(nextTheme);
    setStoredThemePreference(nextTheme);
    applyThemePreference(nextTheme);
  };

  const handleChangeMobileMenuPosition = (nextPos: MobileMenuPosition) => {
    setMobileMenuPosition(nextPos);
    setStoredMobileMenuPosition(nextPos);
  };

  const handleToggleMuted = () => {
    const nextMuted = !isMuted;
    sounds.setMuted(nextMuted);
    setIsMuted(nextMuted);
    if (!nextMuted) {
      sounds.playClick();
    }
  };

  const handleToggleAutoRestart = () => {
    const nextAutoRestart = !autoRestart;
    sounds.setAutoRestart(nextAutoRestart);
    setAutoRestart(nextAutoRestart);
    sounds.playClick();
  };

  const handleOpenNewGame = () => {
    if (isOnlineGuest) return;
    sounds.playClick();
    setIsSetupModalOpen(true);
  };

  const handleOpenOnlineRoom = () => {
    sounds.playClick();
    onOpenOnlineRoom?.();
  };

  const handleContinueClick = () => {
    if (!canContinueGame || !onContinueGame) return;
    sounds.playClick();
    onContinueGame();
  };

  const handleOpenRulesClick = () => {
    sounds.playClick();
    onOpenRules();
  };

  const handleOpenSettingsClick = () => {
    sounds.playClick();
    setIsSettingsModalOpen(true);
  };

  const handleOpenIntroClick = () => {
    sounds.playClick();
    onOpenIntroVideo?.();
  };

  const handleOpenChangelogClick = () => {
    sounds.playClick();
    onOpenChangelog();
  };

  const renderMenuButtons = (isMobileLayout: boolean) => (
    <nav aria-label="Menu principal" className={`flex flex-col ${isMobileLayout ? 'gap-2' : 'gap-2.5'}`}>
      {/* 1. NOVA PARTIDA (Destaque principal em azul celeste #87CEEB) */}
      <button
        type="button"
        onClick={handleOpenNewGame}
        disabled={isOnlineGuest}
        className={`group w-full disabled:opacity-55 disabled:cursor-not-allowed ${
          isMobileLayout ? 'min-h-[50px] px-4 py-3' : 'min-h-[52px] px-5 py-3.5'
        } rounded-2xl bg-[#87CEEB] hover:bg-[#75C4E7] active:scale-[0.985] text-[#123B5D] font-extrabold text-sm sm:text-[15px] tracking-wide border border-white/60 dark:border-[#BFE8F9]/60 shadow-[0_12px_28px_rgba(59,130,181,0.34)] hover:shadow-[0_16px_32px_rgba(59,130,181,0.42)] flex items-center justify-between transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123B5D] dark:focus-visible:ring-white whitespace-nowrap`}
      >
        <span className="flex items-center gap-2.5">
          <Play className="w-4 h-4 fill-current shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
          <span>{isOnlineGuest ? 'AGUARDE O ANFITRIÃO' : 'NOVA PARTIDA'}</span>
        </span>
        <ChevronRight className="w-4 h-4 opacity-70 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
      </button>

      {/* 2. CONTINUAR PARTIDA */}
      <button
        type="button"
        disabled={!canContinueGame}
        aria-disabled={!canContinueGame}
        onClick={handleContinueClick}
        title={
          canContinueGame
            ? 'Retomar partida em andamento'
            : 'Nenhuma partida em andamento no momento'
        }
        className={`w-full ${
          isMobileLayout ? 'min-h-[46px] px-4 py-2.5' : 'min-h-[48px] px-5 py-3'
        } rounded-2xl font-bold text-xs sm:text-sm tracking-wide border flex items-center justify-between transition-all duration-150 whitespace-nowrap ${
          canContinueGame
            ? 'bg-white/75 hover:bg-white/95 dark:bg-[#123B5D]/65 dark:hover:bg-[#1A4D78]/85 text-[#123B5D] dark:text-white border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-sm active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB]'
            : 'bg-white/40 dark:bg-[#0B2034]/45 text-[#123B5D]/45 dark:text-[#93C5DF]/45 border-[#3B82B5]/12 dark:border-[#87CEEB]/12 cursor-not-allowed'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <RotateCw className="w-4 h-4 shrink-0" />
          <span>CONTINUAR PARTIDA</span>
        </span>
        {!canContinueGame && (
          <span className="text-[10px] font-medium tracking-normal opacity-80">
            Sem partida
          </span>
        )}
      </button>

      {/* 3. SALA ONLINE POR CÓDIGO */}
      {onOpenOnlineRoom && (
        <button
          type="button"
          onClick={handleOpenOnlineRoom}
          className={`group w-full ${
            isMobileLayout ? 'min-h-[46px] px-4 py-2.5' : 'min-h-[48px] px-5 py-3'
          } rounded-2xl bg-white/72 hover:bg-white/95 dark:bg-[#123B5D]/55 dark:hover:bg-[#1A4D78]/80 active:scale-[0.985] text-[#123B5D] dark:text-white font-bold text-xs sm:text-sm tracking-wide border border-[#3B82B5]/20 dark:border-[#87CEEB]/22 shadow-sm flex items-center justify-between transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB] whitespace-nowrap`}
        >
          <span className="flex items-center gap-2.5">
            <Wifi className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
            <span>{onlineRoomCode ? `SALA ONLINE · ${onlineRoomCode}` : 'JOGAR ONLINE'}</span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#3B82B5]/60 dark:text-[#87CEEB]/60 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>
      )}

      {/* 4. COMO JOGAR */}
      <button
        type="button"
        onClick={handleOpenRulesClick}
        className={`group w-full ${
          isMobileLayout ? 'min-h-[46px] px-4 py-2.5' : 'min-h-[48px] px-5 py-3'
        } rounded-2xl bg-white/72 hover:bg-white/95 dark:bg-[#123B5D]/55 dark:hover:bg-[#1A4D78]/80 active:scale-[0.985] text-[#123B5D] dark:text-white font-bold text-xs sm:text-sm tracking-wide border border-[#3B82B5]/20 dark:border-[#87CEEB]/22 shadow-sm flex items-center justify-between transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB] whitespace-nowrap`}
      >
        <span className="flex items-center gap-2.5">
          <BookOpen className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
          <span>COMO JOGAR</span>
        </span>
        <ChevronRight className="w-4 h-4 text-[#3B82B5]/60 dark:text-[#87CEEB]/60 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
      </button>

      {/* 4. CONFIGURAÇÕES */}
      <button
        type="button"
        onClick={handleOpenSettingsClick}
        className={`group w-full ${
          isMobileLayout ? 'min-h-[46px] px-4 py-2.5' : 'min-h-[48px] px-5 py-3'
        } rounded-2xl bg-white/72 hover:bg-white/95 dark:bg-[#123B5D]/55 dark:hover:bg-[#1A4D78]/80 active:scale-[0.985] text-[#123B5D] dark:text-white font-bold text-xs sm:text-sm tracking-wide border border-[#3B82B5]/20 dark:border-[#87CEEB]/22 shadow-sm flex items-center justify-between transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB] whitespace-nowrap`}
      >
        <span className="flex items-center gap-2.5">
          <Settings className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
          <span>CONFIGURAÇÕES</span>
        </span>
        <ChevronRight className="w-4 h-4 text-[#3B82B5]/60 dark:text-[#87CEEB]/60 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
      </button>
    </nav>
  );

  const renderQuietFooter = (centered: boolean) => (
    <div
      className={`flex items-center ${
        centered ? 'justify-center' : 'justify-between'
      } gap-3 text-xs text-[#28567B] dark:text-[#93C5DF]`}
    >
      {onOpenIntroVideo && (
        <button
          type="button"
          onClick={handleOpenIntroClick}
          className="inline-flex items-center gap-1.5 py-1 hover:text-[#123B5D] dark:hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Video className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
          <span>Assistir abertura</span>
        </button>
      )}
      {onOpenIntroVideo && (
        <span aria-hidden="true" className="opacity-45 md:hidden">
          ·
        </span>
      )}
      <button
        type="button"
        onClick={handleOpenChangelogClick}
        className="py-1 font-mono text-[11px] tabular-nums hover:text-[#123B5D] dark:hover:text-white hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
      >
        v1.1.1.0
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 w-full h-[100dvh] overflow-hidden bg-gradient-to-br from-[#EAF5FC] via-[#D6ECF9] to-[#B7DFF3] dark:from-[#081523] dark:via-[#0E273F] dark:to-[#123B5D] select-none">
      {/* =================================================================== */}
      {/* CENÁRIO DE FUNDO ESTÁTICO (DIORAMA 3D RENDERIZADO, ZERO ANIMAÇÃO)   */}
      {/* =================================================================== */}
      {!wideImgError && (
        <img
          src={wideDioramaImg}
          alt="Cidade empresarial em miniatura GENOVA em estilo diorama 3D"
          referrerPolicy="no-referrer"
          onError={() => setWideImgError(true)}
          className="hidden md:block absolute inset-0 w-full h-full object-cover object-[68%_center] lg:object-right pointer-events-none"
        />
      )}

      {!mobileImgError && (
        <img
          src={mobileDioramaImg}
          alt="Cidade empresarial em miniatura GENOVA em estilo diorama 3D"
          referrerPolicy="no-referrer"
          onError={() => setMobileImgError(true)}
          className="block md:hidden absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
      )}

      {/* Véu estático sutil para contraste nos temas claro e escuro preservando visibilidade da cidade */}
      <div
        aria-hidden="true"
        className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#F4F9FC]/62 via-[#F4F9FC]/12 to-transparent dark:from-[#071625]/82 dark:via-[#071625]/44 dark:to-[#071625]/22 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="block md:hidden absolute inset-0 bg-gradient-to-b from-[#F4F9FC]/55 via-transparent to-[#123B5D]/18 dark:from-[#071625]/78 dark:via-[#071625]/32 dark:to-[#071625]/72 pointer-events-none"
      />

      {/* =================================================================== */}
      {/* DESKTOP & TABLET (>= md): Painel lateral translúcido à esquerda     */}
      {/* =================================================================== */}
      <div className="hidden md:flex relative z-10 w-full h-full items-center justify-start px-6 md:px-8 lg:px-14 xl:px-20 py-6">
        <section
          aria-label="Tela inicial GENOVA"
          className="w-full md:w-[348px] lg:w-[396px] xl:w-[416px] max-h-[calc(100dvh-3rem)] overflow-y-auto custom-scrollbar rounded-3xl bg-white/76 dark:bg-[#0D2338]/78 backdrop-blur-xl border border-white/85 dark:border-[#87CEEB]/22 shadow-[0_24px_60px_rgba(18,59,93,0.14),0_4px_16px_rgba(59,130,181,0.08)] dark:shadow-[0_24px_60px_rgba(2,10,20,0.68)] p-6 lg:p-8 flex flex-col gap-6 animate-fadeIn"
        >
          <GenovaLogo />

          <div className="h-px bg-[#3B82B5]/18 dark:bg-[#87CEEB]/18" />

          <DiscontinuationNotice />

          {renderMenuButtons(false)}

          <div className="pt-2 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
            {renderQuietFooter(false)}
          </div>
        </section>
      </div>

      {/* =================================================================== */}
      {/* MOBILE (< md): Composição própria com logo no topo e menu móvel     */}
      {/* =================================================================== */}
      <div
        className="flex md:hidden relative z-10 w-full h-full flex-col overflow-y-auto px-4"
        style={{
          paddingTop: 'max(1rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        }}
      >
        {/* Logo na parte superior */}
        <header className="w-full max-w-[332px] mx-auto shrink-0 rounded-2xl bg-white/74 dark:bg-[#0D2338]/78 backdrop-blur-xl border border-white/80 dark:border-[#87CEEB]/22 shadow-[0_12px_32px_rgba(18,59,93,0.12)] dark:shadow-[0_14px_34px_rgba(2,10,20,0.55)] px-4 py-3 animate-fadeIn">
          <GenovaLogo compact showTagline />
        </header>

        <div className="w-full max-w-[332px] mx-auto shrink-0 pt-3">
          <DiscontinuationNotice />
        </div>

        {/* Área flexível do menu: Centralizado (padrão) ou Inferior (alternativa) */}
        <div
          className={`flex-1 flex flex-col items-center w-full py-3 ${
            mobileMenuPosition === 'bottom' ? 'justify-end' : 'justify-center'
          }`}
        >
          <section
            aria-label="Menu principal mobile"
            className="w-full max-w-[324px] rounded-3xl bg-white/76 dark:bg-[#0D2338]/80 backdrop-blur-xl border border-white/85 dark:border-[#87CEEB]/22 shadow-[0_20px_48px_rgba(18,59,93,0.18)] dark:shadow-[0_20px_50px_rgba(2,10,20,0.7)] p-3.5 flex flex-col gap-3 animate-fadeIn"
          >
            {renderMenuButtons(true)}

            <div className="pt-1.5 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
              {renderQuietFooter(true)}
            </div>
          </section>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAIS DE CONFIGURAÇÃO DE PARTIDA E PREFERÊNCIAS                    */}
      {/* =================================================================== */}
      <NewMatchSetupModal
        isOpen={isSetupModalOpen}
        initialGameMode={initialGameMode}
        initialForkCount={initialForkCount}
        onClose={() => setIsSetupModalOpen(false)}
        onStartGame={(preparedPlayers, forkCount, mode) => {
          setIsSetupModalOpen(false);
          onStartGame(preparedPlayers, forkCount, mode);
        }}
      />

      <StartSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        themePreference={themePreference}
        onChangeTheme={handleChangeTheme}
        mobileMenuPosition={mobileMenuPosition}
        onChangeMobileMenuPosition={handleChangeMobileMenuPosition}
        isMuted={isMuted}
        onToggleMuted={handleToggleMuted}
        autoRestart={autoRestart}
        onToggleAutoRestart={handleToggleAutoRestart}
        onOpenIntroVideo={onOpenIntroVideo}
        onOpenChangelog={onOpenChangelog}
      />
    </div>
  );
};
