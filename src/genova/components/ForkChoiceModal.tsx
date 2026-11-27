import React, { useState } from 'react';
import { ForkDecisionState, Player } from '../types/game';
import { GitFork, ArrowRight, Compass, Sparkles } from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface ForkChoiceModalProps {
  decision: ForkDecisionState | null;
  activePlayer: Player;
  onSelectRoute: (chosenNextTileId: string) => void;
}

export const ForkChoiceModal: React.FC<ForkChoiceModalProps> = ({
  decision,
  activePlayer,
  onSelectRoute,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!decision) return null;

  const handleSelect = (nextTileId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    sounds.playClick();
    setTimeout(() => {
      onSelectRoute(nextTileId);
      setIsSubmitting(false);
    }, 160);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fork-choice-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none ${
        isSubmitting ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
    >
      <div
        className={`relative w-full max-w-lg rounded-3xl bg-white/94 dark:bg-[#0D2338]/94 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.24)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.75)] p-5 sm:p-6 overflow-hidden ${
          isSubmitting ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-3 pb-3.5 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 mb-4">
          <div className="p-2.5 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 text-[#123B5D] dark:text-[#87CEEB] shrink-0">
            <GitFork className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF]">
                Caminho Dividido
              </span>
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/70 shadow-xs shrink-0"
                style={{ backgroundColor: activePlayer.color.hex }}
              />
            </div>
            <h3
              id="fork-choice-title"
              className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white leading-tight truncate"
            >
              {decision.forkTitle}
            </h3>
          </div>
        </div>

        {/* Description & Status */}
        <div className="rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 p-3.5 mb-4 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
            <span className="font-bold text-[#123B5D] dark:text-white flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
              <span>{activePlayer.name}: Para onde você quer ir?</span>
            </span>
            <span className="px-2 py-0.5 rounded-lg font-mono font-bold text-[11px] tabular-nums bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/35">
              Faltam {decision.remainingSteps} {decision.remainingSteps === 1 ? 'passo' : 'passos'}
            </span>
          </div>
          <p className="text-[#28567B] dark:text-[#A9D1E8] text-xs leading-relaxed">
            {decision.isTurnStart
              ? `Você começou o seu turno bem onde o caminho se divide. Escolha qual rota seguir para andar seus ${decision.remainingSteps} passos.`
              : `O caminho se dividiu! Escolha por onde quer continuar para andar os ${decision.remainingSteps} passos restantes.`}
          </p>
        </div>

        {/* Route Options */}
        <div className="space-y-2.5">
          {decision.options.map((option, index) => {
            const isShortcut = option.branchType === 'shortcut';

            return (
              <button
                key={option.targetTileId}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSelect(option.targetTileId)}
                className={`w-full min-h-[72px] p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB] ${
                  isShortcut
                    ? 'bg-[#87CEEB]/14 hover:bg-[#87CEEB]/26 dark:bg-[#123B5D]/65 dark:hover:bg-[#1A4D78]/80 border-[#3B82B5]/35 dark:border-[#87CEEB]/40 shadow-sm'
                    : 'bg-[#F4F9FC] hover:bg-[#E4F2FA] dark:bg-[#081726]/70 dark:hover:bg-[#123B5D]/65 border-[#3B82B5]/18 dark:border-[#87CEEB]/18 hover:border-[#3B82B5]/45 dark:hover:border-[#87CEEB]/40'
                } ${isSubmitting ? 'opacity-50 pointer-events-none' : 'active:scale-[0.99]'}`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider border ${
                        isShortcut
                          ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
                          : 'bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border-[#3B82B5]/25 dark:border-[#87CEEB]/30'
                      }`}
                    >
                      {isShortcut && <Sparkles className="w-2.5 h-2.5 shrink-0" />}
                      {isShortcut ? 'Caminho Curto (Atalho)' : 'Caminho Normal'}
                    </span>
                    <span className="text-[11px] font-mono text-[#3B82B5] dark:text-[#93C5DF] tabular-nums">
                      Opção {index + 1}
                    </span>
                  </div>
                  <h4 className="font-display font-extrabold text-sm sm:text-[15px] text-[#123B5D] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-[#87CEEB] transition-colors">
                    {option.label}
                  </h4>
                  <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] mt-0.5 line-clamp-2 leading-snug">
                    {option.description}
                  </p>
                </div>

                <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0D2338] border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 group-hover:bg-[#87CEEB] text-[#3B82B5] dark:text-[#87CEEB] group-hover:text-[#123B5D] transition-all shrink-0 flex items-center justify-center shadow-xs">
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] text-center font-mono mt-4">
          Clique em uma das opções acima para continuar andando
        </p>
      </div>
    </div>
  );
};
