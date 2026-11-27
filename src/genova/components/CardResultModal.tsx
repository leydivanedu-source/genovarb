import React, { useState } from 'react';
import { PendingCardResultState } from '../types/cards';
import {
  Trophy,
  AlertTriangle,
  AlertOctagon,
  ArrowRight,
  Eye,
  Maximize2,
  Award,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  CheckCircle2,
  Compass,
  GraduationCap,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface CardResultModalProps {
  resultState: PendingCardResultState;
  onContinue: () => void;
}

export const CardResultModal: React.FC<CardResultModalProps> = ({
  resultState,
  onContinue,
}) => {
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [isClosing, setIsClosing] = useState<boolean>(false);

  const {
    card,
    playerName,
    playerColorHex,
    gameMode,
    selectedOptionText,
    classification,
    feedback,
    explanation,
    scorePoints,
    movementSteps,
    fromTileId,
    fromTileName,
    toTileId,
    toTileName,
  } = resultState;

  const isCardsOnly = gameMode === 'cards_only';

  const handleContinue = () => {
    if (isClosing) return;
    setIsClosing(true);
    sounds.playClick();
    setTimeout(() => {
      onContinue();
    }, 160);
  };

  const isRecommended = classification.type === 'recommended';
  const isReasonable = classification.type === 'reasonable';

  const classificationTheme = isRecommended
    ? {
        border: 'border-emerald-500/40 dark:border-emerald-500/45',
        cardBg: 'bg-emerald-500/10 dark:bg-emerald-950/35',
        iconBox: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300',
        textTitle: 'text-emerald-700 dark:text-emerald-300',
        icon: Trophy,
      }
    : isReasonable
    ? {
        border: 'border-amber-500/40 dark:border-amber-500/45',
        cardBg: 'bg-amber-500/10 dark:bg-amber-950/35',
        iconBox: 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300',
        textTitle: 'text-amber-700 dark:text-amber-300',
        icon: AlertTriangle,
      }
    : {
        border: 'border-rose-500/40 dark:border-rose-500/45',
        cardBg: 'bg-rose-500/10 dark:bg-rose-950/35',
        iconBox: 'bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300',
        textTitle: 'text-rose-700 dark:text-rose-300',
        icon: AlertOctagon,
      };

  const ClassificationIcon = classificationTheme.icon;

  // Barra minimizada coerente com o HUD azul GENOVA
  if (isMinimized) {
    return (
      <div className="fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-40 pointer-events-auto select-none max-w-[92vw] sm:max-w-md w-full animate-slideUpSubtle">
        <div
          onClick={() => {
            sounds.playClick();
            setIsMinimized(false);
          }}
          className="p-3 sm:p-3.5 bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-xl border border-[#3B82B5]/35 dark:border-[#87CEEB]/35 rounded-2xl shadow-[0_16px_40px_rgba(18,59,93,0.24)] dark:shadow-[0_18px_42px_rgba(2,10,20,0.75)] flex items-center justify-between gap-3 cursor-pointer hover:border-[#3B82B5] dark:hover:border-[#87CEEB] transition-all hover:scale-[1.01]"
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div
              className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/70 shadow-xs"
              style={{ backgroundColor: playerColorHex }}
            />
            <div className="truncate">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 text-[#3B82B5] dark:text-[#93C5DF]">
                <span className="text-[#123B5D] dark:text-white">{playerName}</span>
                <span aria-hidden="true">·</span>
                <span className={classificationTheme.textTitle}>{classification.title}</span>
              </div>
              <div className="text-xs sm:text-sm font-display font-bold text-[#123B5D] dark:text-white truncate">
                {card.title}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] font-extrabold text-xs shrink-0 transition-colors shadow-sm cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Ver Resultado</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-result-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none overflow-y-auto ${
        isClosing ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
    >
      <div
        className={`relative w-full max-w-2xl rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] overflow-hidden flex flex-col max-h-[92vh] transition-all ${
          isClosing ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        {/* Filete discreto de categoria no topo */}
        <div
          className="h-1 w-full shrink-0"
          style={{ backgroundColor: card.categoryColor }}
        />

        {/* Cabeçalho */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-start justify-between gap-3 shrink-0">
          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono text-[#3B82B5] dark:text-[#93C5DF]">
              <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#123B5D] dark:text-white">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: card.categoryColor }}
                />
                {card.categoryName}
              </span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span className="font-bold">{card.id}</span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span className="px-2 py-0.5 rounded-md bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#1F4E75] dark:text-[#87CEEB] font-semibold">
                {isCardsOnly ? 'Modo Somente Cartas' : 'Modo Tabuleiro + Cartas'}
              </span>
            </div>
            <h2
              id="card-result-title"
              className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white tracking-tight leading-snug"
            >
              {card.title}
            </h2>
          </div>

          {/* Indicador do Jogador */}
          <div className="flex items-center gap-2 bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 rounded-xl px-2.5 py-1.5 shrink-0">
            <div
              className="w-3.5 h-3.5 rounded-full border border-white/70 shadow-xs shrink-0"
              style={{ backgroundColor: playerColorHex }}
            />
            <div className="text-right">
              <div className="text-[9px] text-[#3B82B5] dark:text-[#93C5DF] font-mono leading-none">
                Resultado de
              </div>
              <div className="text-xs font-bold text-[#123B5D] dark:text-white leading-tight truncate max-w-[92px]">
                {playerName}
              </div>
            </div>
          </div>
        </div>

        {/* Conteúdo com Scroll */}
        <div className="p-4 sm:p-6 space-y-3.5 overflow-y-auto custom-scrollbar text-sm text-[#1F4E75] dark:text-[#D5ECF8]">
          {/* Bloco Principal de Classificação */}
          <div
            className={`p-4 rounded-2xl border ${classificationTheme.border} ${classificationTheme.cardBg} space-y-2 animate-slideUpSubtle`}
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl border ${classificationTheme.iconBox} shrink-0`}>
                  <ClassificationIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <h3 className={`font-display text-lg sm:text-xl font-extrabold tracking-tight ${classificationTheme.textTitle}`}>
                    {classification.title}
                  </h3>
                  <p className="text-xs text-[#1F4E75] dark:text-[#D5ECF8] font-medium">
                    {classification.subtitle}
                  </p>
                </div>
              </div>

              {/* Impacto no Modo */}
              {isCardsOnly ? (
                typeof movementSteps === 'number' &&
                (movementSteps > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 font-mono font-bold text-xs sm:text-sm tabular-nums animate-badgePop">
                    <ArrowUpRight className="w-4 h-4 shrink-0" />
                    +{movementSteps} {movementSteps === 1 ? 'casa' : 'casas'}
                  </span>
                ) : movementSteps < 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40 font-mono font-bold text-xs sm:text-sm tabular-nums animate-badgePop">
                    <ArrowDownRight className="w-4 h-4 shrink-0" />
                    {movementSteps} {Math.abs(movementSteps) === 1 ? 'casa' : 'casas'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 font-mono font-bold text-xs sm:text-sm tabular-nums animate-badgePop">
                    <Minus className="w-4 h-4 shrink-0" />
                    0 casas (Permanece)
                  </span>
                ))
              ) : (
                typeof scorePoints === 'number' &&
                (scorePoints > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 font-mono font-bold text-xs sm:text-sm tabular-nums animate-badgePop">
                    <Award className="w-4 h-4 shrink-0" />
                    +{scorePoints} Pontos
                  </span>
                ) : scorePoints < 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40 font-mono font-bold text-xs sm:text-sm tabular-nums animate-badgePop">
                    <AlertOctagon className="w-4 h-4 shrink-0" />
                    {scorePoints} Pontos
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 font-mono font-bold text-xs sm:text-sm tabular-nums animate-badgePop">
                    <Minus className="w-4 h-4 shrink-0" />
                    0 Pontos (Neutro)
                  </span>
                ))
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#123B5D] dark:text-[#D5ECF8] leading-relaxed pt-1">
              {classification.aspectNote}
            </p>
          </div>

          {/* Sua Escolha */}
          <div className="p-3.5 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF]">
              <Compass className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB]" />
              <span>Sua Escolha Foi:</span>
            </div>
            <p className="text-xs sm:text-sm text-[#123B5D] dark:text-white font-semibold leading-relaxed">
              "{selectedOptionText}"
            </p>
          </div>

          {/* O Que Aconteceu Depois */}
          <div className="p-3.5 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#87CEEB]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>O Que Aconteceu Depois:</span>
            </div>
            <p className="text-xs sm:text-sm text-[#1F4E75] dark:text-[#D5ECF8] leading-relaxed">
              {feedback}
            </p>
          </div>

          {/* Atualização no Tabuleiro / Placar */}
          <div className="p-3.5 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 text-xs font-mono">
            {isCardsOnly ? (
              <div className="text-[#1F4E75] dark:text-[#D5ECF8]">
                <span className="text-[#3B82B5] dark:text-[#93C5DF]">Seu Peão no Tabuleiro:</span>{' '}
                <strong className="text-[#123B5D] dark:text-white">
                  Casa #{fromTileId} {fromTileName ? `(${fromTileName})` : ''} → Casa #{toTileId}{' '}
                  {toTileName ? `(${toTileName})` : ''}
                </strong>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1 font-semibold">
                  ✓ Posição atualizada no placar.
                </div>
              </div>
            ) : (
              <div className="text-[#1F4E75] dark:text-[#D5ECF8]">
                <span className="text-[#3B82B5] dark:text-[#93C5DF]">Pontos Desta Rodada:</span>{' '}
                <strong
                  className={
                    scorePoints && scorePoints > 0
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : scorePoints && scorePoints < 0
                      ? 'text-rose-600 dark:text-rose-300'
                      : 'text-[#123B5D] dark:text-white'
                  }
                >
                  {scorePoints && scorePoints > 0
                    ? `+${scorePoints} pontos ganhos!`
                    : scorePoints && scorePoints < 0
                    ? `${scorePoints} pontos perdidos`
                    : 'Nenhum ponto ganho ou perdido (0 pts)'}
                </strong>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1 font-semibold">
                  ✓ Pontos atualizados no placar.
                </div>
              </div>
            )}
          </div>

          {/* Aprendizado Estratégico */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#87CEEB]/16 dark:bg-[#123B5D]/65 border border-[#3B82B5]/30 dark:border-[#87CEEB]/30 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#87CEEB]">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>O Que Aprendemos Com Isso:</span>
            </div>
            <p className="text-xs sm:text-sm text-[#123B5D] dark:text-[#D5ECF8] leading-relaxed">
              {explanation}
            </p>
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 bg-[#F4F9FC]/75 dark:bg-[#081726]/55 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setIsMinimized(true);
            }}
            className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold text-[#3B82B5] hover:text-[#123B5D] dark:text-[#87CEEB] dark:hover:text-white hover:bg-[#87CEEB]/20 dark:hover:bg-[#87CEEB]/15 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>Espiar o Tabuleiro</span>
          </button>

          <button
            type="button"
            disabled={isClosing}
            onClick={handleContinue}
            className={`min-h-[46px] py-2.5 px-5 sm:px-6 font-extrabold text-xs sm:text-sm rounded-xl transition-all flex items-center justify-center gap-2 ml-auto ${
              isClosing
                ? 'bg-slate-200/80 dark:bg-[#081726]/60 text-[#123B5D]/40 dark:text-[#93C5DF]/40 cursor-not-allowed'
                : 'bg-[#87CEEB] hover:bg-[#72C3E6] active:scale-[0.985] text-[#123B5D] shadow-[0_8px_22px_rgba(59,130,181,0.28)] cursor-pointer'
            }`}
          >
            <span>{isClosing ? 'Passando a Vez...' : 'Continuar (Próximo Jogador)'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};
