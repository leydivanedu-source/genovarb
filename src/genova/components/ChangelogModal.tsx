import React from 'react';
import { X, GitCommit, Tag, Wifi, Save, Eye, Wrench } from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface ChangelogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ isOpen, onClose }) => {
  const [isClosing, setIsClosing] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRequestClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    sounds.playClick();
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 160);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="changelog-modal-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none ${
        isClosing ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
    >
      <div
        className={`relative w-full max-w-xl rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] overflow-hidden flex flex-col max-h-[86vh] ${
          isClosing ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 shrink-0">
              <Tag className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="changelog-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white truncate"
              >
                Registro de Versões — GENOVA
              </h2>
              <p className="text-xs text-[#3B82B5] dark:text-[#93C5DF]">
                Histórico de evolução das mecânicas e interface.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Fechar registro de versões"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Versão atual */}
        <div className="p-5 sm:p-6 space-y-3.5 overflow-y-auto custom-scrollbar">
          {/* Versão 1.1.1.0 — mais recente (multiplayer pelo servidor) */}
          <div className="p-4 rounded-2xl bg-[#87CEEB]/22 dark:bg-[#123B5D]/70 border border-[#3B82B5]/45 dark:border-[#87CEEB]/45">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-[#87CEEB] text-sm">
                <GitCommit className="w-4 h-4 shrink-0" /> Versão 1.1.1.0
              </span>
              <span className="shrink-0 rounded-full bg-[#123B5D] dark:bg-[#87CEEB] text-white dark:text-[#081726] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                Mais recente
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li className="flex items-start gap-2 text-xs text-[#28567B] dark:text-[#A9D1E8]">
                <Wifi className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#3B82B5] dark:text-[#87CEEB]" />
                <span>Modo multiplayer mais estável.</span>
              </li>
            </ul>
          </div>

          {/* Versão 1.1.0.3 — ajuste menor (tom discreto) */}
          <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-300/50 dark:border-slate-600/40">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-600 dark:text-slate-300 text-sm">
                <GitCommit className="w-4 h-4 shrink-0" /> Versão 1.1.0.3
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Wrench className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>Correção de bugs e melhoria de desempenho.</span>
              </li>
            </ul>
          </div>

          {/* Versão 1.1.0.2 — mais recente (recurso de multiplayer) */}
          <div className="p-4 rounded-2xl bg-[#87CEEB]/22 dark:bg-[#123B5D]/70 border border-[#3B82B5]/45 dark:border-[#87CEEB]/45">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-[#87CEEB] text-sm">
                <GitCommit className="w-4 h-4 shrink-0" /> Versão 1.1.0.2
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li className="flex items-start gap-2 text-xs text-[#28567B] dark:text-[#A9D1E8]">
                <Eye className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#3B82B5] dark:text-[#87CEEB]" />
                <span>
                  Você agora consegue ver o tabuleiro enquanto seu amigo joga, no modo multiplayer.
                </span>
              </li>
            </ul>
          </div>

          {/* Versão 1.1.0.1 — ajuste menor (tom discreto) */}
          <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-300/50 dark:border-slate-600/40">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-600 dark:text-slate-300 text-sm">
                <GitCommit className="w-4 h-4 shrink-0" /> Versão 1.1.0.1
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Save className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>Salvamento local habilitado.</span>
              </li>
            </ul>
          </div>

          {/* Versão 1.1.0 */}
          <div className="p-4 rounded-2xl bg-[#87CEEB]/22 dark:bg-[#123B5D]/70 border border-[#3B82B5]/45 dark:border-[#87CEEB]/45">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-[#87CEEB] text-sm">
                <GitCommit className="w-4 h-4 shrink-0" /> Versão 1.1.0
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              <li className="flex items-start gap-2 text-xs text-[#28567B] dark:text-[#A9D1E8]">
                <Wifi className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#3B82B5] dark:text-[#87CEEB]" />
                <span>Modo multiplayer por WI-FI e Dados Móveis.</span>
              </li>
            </ul>
          </div>

          {/* Versão 1.0.0 */}
          <div className="p-4 rounded-2xl bg-[#87CEEB]/10 dark:bg-[#123B5D]/40 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-[#87CEEB] text-sm">
              <GitCommit className="w-4 h-4 shrink-0" /> Versão 1.0.0
            </span>
            <p className="mt-2 text-xs text-[#28567B] dark:text-[#A9D1E8]">Nenhuma novidade registrada.</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 bg-[#F4F9FC]/75 dark:bg-[#081726]/55 flex justify-end shrink-0">
          <button
            type="button"
            onClick={handleRequestClose}
            className="min-h-[42px] px-5 py-2 bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] font-extrabold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer shadow-sm"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
