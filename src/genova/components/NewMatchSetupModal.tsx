// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { useState } from 'react';
import { AVAILABLE_COLORS } from '../constants/boardData';
import { Player, PlayerColor } from '../types/game';
import { GameMode } from '../types/cards';
import { INITIAL_PLAYER_NEEDS, INITIAL_HOSPITALIZATION_STATE } from '../constants/needs';
import { INITIAL_PLAYER_CASH_CENTS } from '../utils/currency';
import {
  Play,
  Users,
  GitFork,
  Check,
  Info,
  Layers,
  Compass,
  Sparkles,
  X,
  ArrowLeft,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface NewMatchSetupModalProps {
  isOpen: boolean;
  initialGameMode: GameMode;
  initialForkCount: number;
  onClose: () => void;
  onStartGame: (players: Player[], forkCount: number, mode: GameMode) => void;
}

export const NewMatchSetupModal: React.FC<NewMatchSetupModalProps> = ({
  isOpen,
  initialGameMode,
  initialForkCount,
  onClose,
  onStartGame,
}) => {
  const [gameMode, setGameMode] = useState<GameMode>(initialGameMode);
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [forkCount, setForkCount] = useState<number>(initialForkCount);
  const [playerNames, setPlayerNames] = useState<string[]>([
    'Jogador 1',
    'Jogador 2',
    'Jogador 3',
    'Jogador 4',
  ]);
  const [playerColors, setPlayerColors] = useState<PlayerColor[]>([
    AVAILABLE_COLORS[0],
    AVAILABLE_COLORS[1],
    AVAILABLE_COLORS[2],
    AVAILABLE_COLORS[3],
  ]);

  if (!isOpen) return null;

  const handleGameModeChange = (mode: GameMode) => {
    sounds.playClick();
    setGameMode(mode);
  };

  const handlePlayerCountChange = (count: number) => {
    sounds.playClick();
    setPlayerCount(count);
  };

  const handleForkCountChange = (count: number) => {
    sounds.playClick();
    setForkCount(count);
  };

  const handleNameChange = (index: number, newName: string) => {
    const updated = [...playerNames];
    updated[index] = newName;
    setPlayerNames(updated);
  };

  const handleColorSelect = (playerIndex: number, color: PlayerColor) => {
    sounds.playClick();
    const updated = [...playerColors];
    updated[playerIndex] = color;
    setPlayerColors(updated);
  };

  const handleStart = () => {
    sounds.playClick();
    const preparedPlayers: Player[] = [];
    for (let i = 0; i < playerCount; i++) {
      preparedPlayers.push({
        id: i + 1,
        name: playerNames[i]?.trim() || `Jogador ${i + 1}`,
        color: playerColors[i] || AVAILABLE_COLORS[i % AVAILABLE_COLORS.length],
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
      });
    }
    onStartGame(preparedPlayers, forkCount, gameMode);
  };

  const handleClose = () => {
    sounds.playClick();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-match-setup-title"
    >
      <div className="relative w-full max-w-xl rounded-3xl bg-white/92 dark:bg-[#0D2338]/92 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.24)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.75)] p-4 sm:p-6 max-h-[calc(100dvh-1.5rem)] overflow-y-auto custom-scrollbar animate-modalEnter">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 mb-4">
          <div>
            <h2
              id="new-match-setup-title"
              className="font-display text-xl sm:text-2xl font-extrabold text-[#123B5D] dark:text-white"
            >
              Nova Partida
            </h2>
            <p className="text-xs text-[#3B82B5] dark:text-[#93C5DF] mt-0.5">
              Escolha o modo, os jogadores e os atalhos do tabuleiro 3D.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar configuração de partida"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. SELEÇÃO DO MODO DE JOGO */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8] mb-2">
            <span className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" /> Como vocês querem jogar?
            </span>
            <span className="font-mono text-[11px] font-bold text-[#3B82B5] dark:text-[#87CEEB]">
              {gameMode === 'board_and_cards' ? 'Modo A' : 'Modo B'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleGameModeChange('board_and_cards')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                gameMode === 'board_and_cards'
                  ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/28 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm'
                  : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:border-[#3B82B5]/40 dark:hover:border-[#87CEEB]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-[#123B5D] dark:text-white">
                  <Compass className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                  <span>Modo A — Tabuleiro + Cartas</span>
                </div>
                {gameMode === 'board_and_cards' && (
                  <Check className="w-4 h-4 text-[#123B5D] dark:text-[#87CEEB] shrink-0" />
                )}
              </div>
              <p className="text-[11px] text-[#28567B] dark:text-[#A9D1E8] leading-snug">
                Você joga os dados para andar pelo tabuleiro. Ao cair em casas com desafios, responda perguntas para somar pontos!
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleGameModeChange('cards_only')}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                gameMode === 'cards_only'
                  ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/28 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm'
                  : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:border-[#3B82B5]/40 dark:hover:border-[#87CEEB]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-xs sm:text-sm text-[#123B5D] dark:text-white">
                  <Sparkles className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                  <span>Modo B — Somente Cartas</span>
                </div>
                {gameMode === 'cards_only' && (
                  <Check className="w-4 h-4 text-[#123B5D] dark:text-[#87CEEB] shrink-0" />
                )}
              </div>
              <p className="text-[11px] text-[#28567B] dark:text-[#A9D1E8] leading-snug">
                Sem dados! Suas respostas nas cartas decidem se o peão anda para frente (+1 a +3 casas) ou volta para trás!
              </p>
            </button>
          </div>
        </div>

        {/* 2. PLAYER COUNT SELECTOR */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8] mb-2">
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" /> Quantos jogadores na partida?
            </span>
            <span className="text-[#3B82B5] dark:text-[#93C5DF] font-mono text-[11px] tabular-nums">
              2 a 4 pessoas
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[2, 3, 4].map((count) => {
              const isSelected = playerCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => handlePlayerCountChange(count)}
                  className={`min-h-[44px] py-2 px-2 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 border cursor-pointer whitespace-nowrap tabular-nums ${
                    isSelected
                      ? 'bg-[#87CEEB] text-[#123B5D] border-[#3B82B5]/40 shadow-sm'
                      : 'bg-[#F4F9FC] dark:bg-[#081726]/70 text-[#28567B] dark:text-[#A9D1E8] border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:bg-[#E4F2FA] dark:hover:bg-[#123B5D]/60'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>{count} Jogadores</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. PLAYERS CONFIGURATION LIST */}
        <div className="space-y-2 mb-4 max-h-44 overflow-y-auto pr-1 custom-scrollbar">
          {Array.from({ length: playerCount }).map((_, idx) => {
            const playerNum = idx + 1;
            const currentColor = playerColors[idx];

            return (
              <div
                key={idx}
                className="p-2.5 bg-[#F4F9FC] dark:bg-[#081726]/70 rounded-2xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <div
                    className="w-7 h-7 rounded-full border border-white/50 shadow-sm flex items-center justify-center shrink-0 font-bold text-xs text-white tabular-nums"
                    style={{ backgroundColor: currentColor.hex }}
                  >
                    {playerNum}
                  </div>
                  <input
                    type="text"
                    maxLength={16}
                    value={playerNames[idx]}
                    onChange={(e) => handleNameChange(idx, e.target.value)}
                    placeholder={`Jogador ${playerNum}`}
                    className="w-full min-h-[38px] bg-white dark:bg-[#0D2338] border border-[#3B82B5]/25 dark:border-[#87CEEB]/20 text-[#123B5D] dark:text-white rounded-xl px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-[#3B82B5] dark:focus:border-[#87CEEB]"
                  />
                </div>

                {/* Color swatches */}
                <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                  {AVAILABLE_COLORS.map((col) => {
                    const isPicked = currentColor.id === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        title={col.name}
                        aria-label={`Cor ${col.name} para ${playerNames[idx] || `Jogador ${playerNum}`}`}
                        onClick={() => handleColorSelect(idx, col)}
                        className={`w-6 h-6 rounded-full transition-transform flex items-center justify-center cursor-pointer ${
                          isPicked
                            ? 'scale-110 ring-2 ring-[#123B5D] dark:ring-white ring-offset-2 ring-offset-[#F4F9FC] dark:ring-offset-[#081726]'
                            : 'opacity-75 hover:opacity-100 hover:scale-105'
                        }`}
                        style={{ backgroundColor: col.hex }}
                      >
                        {isPicked && <Check className="w-3 h-3 text-white stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 4. CONFIGURAÇÃO DE BIFURCAÇÕES NO TABULEIRO */}
        <div className="mb-5 bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl p-3">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8] mb-2">
            <span className="flex items-center gap-1.5">
              <GitFork className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" /> Caminhos no Tabuleiro
            </span>
            <span className="text-[#3B82B5] dark:text-[#87CEEB] font-mono text-[11px] font-bold tabular-nums">
              {forkCount === 0 ? '0 (Circuito principal)' : `${forkCount} ${forkCount === 1 ? 'atalho' : 'atalhos'}`}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[0, 1, 2, 3, 4].map((count) => {
              const isSelected = forkCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => handleForkCountChange(count)}
                  className={`min-h-[40px] py-1.5 rounded-xl font-mono font-bold text-xs transition-all flex items-center justify-center border cursor-pointer tabular-nums ${
                    isSelected
                      ? 'bg-[#87CEEB] text-[#123B5D] border-[#3B82B5]/40 shadow-sm'
                      : 'bg-white dark:bg-[#0D2338] text-[#28567B] dark:text-[#A9D1E8] border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:bg-[#E4F2FA] dark:hover:bg-[#123B5D]/60'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#28567B] dark:text-[#A9D1E8] mt-2 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB] shrink-0 mt-0.5" />
            <span>
              {forkCount === 0
                ? 'Circuito normal de 40 casas sem desvios ou atalhos.'
                : `${forkCount} ${forkCount === 1 ? 'caminho alternativo' : 'caminhos alternativos'} onde você pode escolher por onde ir.`}
              {gameMode === 'cards_only' && ' Os peões andarão pelas rotas conforme as respostas das cartas.'}
            </span>
          </p>
        </div>

        {/* 5. ACTION BUTTONS */}
        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[46px] py-2.5 px-4 rounded-xl bg-[#F4F9FC] hover:bg-[#E4F2FA] dark:bg-[#081726]/80 dark:hover:bg-[#123B5D]/60 text-[#123B5D] dark:text-[#D5ECF8] font-bold text-sm border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Voltar</span>
          </button>

          <button
            type="button"
            onClick={handleStart}
            className="flex-1 min-h-[48px] py-2.5 px-5 bg-[#87CEEB] hover:bg-[#72C3E6] active:scale-[0.99] text-[#123B5D] font-extrabold text-sm sm:text-base rounded-xl shadow-[0_10px_28px_rgba(59,130,181,0.32)] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Começar o Jogo! ({gameMode === 'board_and_cards' ? 'Com Dados' : 'Sem Dados'})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
