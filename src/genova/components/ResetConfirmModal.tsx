import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface ResetConfirmModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirmRestart: () => void;
  onReturnToSetup: () => void;
}

export const ResetConfirmModal: React.FC<ResetConfirmModalProps> = ({
  isOpen,
  onCancel,
  onConfirmRestart,
  onReturnToSetup,
}) => {
  const [isClosing, setIsClosing] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const triggerWithExit = (cb: () => void) => {
    if (isClosing) return;
    setIsClosing(true);
    sounds.playClick();
    setTimeout(() => {
      setIsClosing(false);
      cb();
    }, 160);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-confirm-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none ${
        isClosing ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
    >
      <div
        className={`relative w-full max-w-md rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] p-6 text-center ${
          isClosing ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-rose-500/12 border border-rose-500/35 text-rose-600 dark:text-rose-300 mx-auto flex items-center justify-center mb-3.5">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <h3
          id="reset-confirm-title"
          className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white mb-1.5"
        >
          Quer Reiniciar a Partida?
        </h3>
        <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] mb-6 leading-relaxed">
          Você pode começar tudo de novo agora ou voltar para a tela inicial para trocar jogadores e modo de jogo:
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => triggerWithExit(onConfirmRestart)}
            className="w-full min-h-[46px] py-2.5 px-4 bg-[#87CEEB] hover:bg-[#72C3E6] active:scale-[0.985] text-[#123B5D] font-extrabold rounded-xl text-sm flex items-center justify-center gap-2 shadow-[0_8px_22px_rgba(59,130,181,0.28)] transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Jogar de novo com os mesmos nomes</span>
          </button>

          <button
            type="button"
            onClick={() => triggerWithExit(onReturnToSetup)}
            className="w-full min-h-[44px] py-2.5 px-4 bg-[#F4F9FC] hover:bg-[#E4F2FA] dark:bg-[#081726]/80 dark:hover:bg-[#123B5D]/70 text-[#123B5D] dark:text-[#D5ECF8] font-bold rounded-xl text-sm flex items-center justify-center gap-2 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 transition-all cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
            <span>Voltar ao Início (Mudar Jogadores ou Modo)</span>
          </button>

          <button
            type="button"
            onClick={() => triggerWithExit(onCancel)}
            className="w-full min-h-[40px] py-2 px-4 text-[#3B82B5] hover:text-[#123B5D] dark:text-[#93C5DF] dark:hover:text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            Continuar o jogo atual
          </button>
        </div>
      </div>
    </div>
  );
};
