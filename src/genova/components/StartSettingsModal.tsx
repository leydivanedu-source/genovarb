import React, { useState } from 'react';
import { CreditsRoll } from './CreditsRoll';
import {
  X,
  Sun,
  Moon,
  Monitor,
  Smartphone,
  Volume2,
  VolumeX,
  Video,
  FileClock,
  AlignCenter,
  ArrowDownToLine,
  Users,
  RefreshCw,
} from 'lucide-react';
import { ThemePreference, MobileMenuPosition } from '../utils/uiPreferences';
import { sounds } from '../audio/soundEffects';

interface StartSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  themePreference: ThemePreference;
  onChangeTheme: (theme: ThemePreference) => void;
  mobileMenuPosition: MobileMenuPosition;
  onChangeMobileMenuPosition: (pos: MobileMenuPosition) => void;
  isMuted: boolean;
  onToggleMuted: () => void;
  autoRestart: boolean;
  onToggleAutoRestart: () => void;
  onOpenIntroVideo?: () => void;
  onOpenChangelog: () => void;
}

export const StartSettingsModal: React.FC<StartSettingsModalProps> = ({
  isOpen,
  onClose,
  themePreference,
  onChangeTheme,
  mobileMenuPosition,
  onChangeMobileMenuPosition,
  isMuted,
  onToggleMuted,
  autoRestart,
  onToggleAutoRestart,
  onOpenIntroVideo,
  onOpenChangelog,
}) => {
  const [showCredits, setShowCredits] = useState(false);
  if (!isOpen) return null;
  if (showCredits) return <CreditsRoll onClose={() => setShowCredits(false)} />;

  const handleClose = () => {
    sounds.playClick();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#123B5D]/35 dark:bg-slate-950/70 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-settings-title"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white/90 dark:bg-[#0D2338]/92 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.22)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.7)] p-5 sm:p-6 max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar animate-modalEnter">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 mb-5">
          <div>
            <h2
              id="start-settings-title"
              className="font-display text-xl font-bold text-[#123B5D] dark:text-white"
            >
              Configurações
            </h2>
            <p className="text-xs text-[#3B82B5] dark:text-[#93C5DF] mt-0.5">
              Personalize a aparência e o conforto da interface.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar configurações"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* 1. Aparência */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8] mb-2">
              Aparência
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
              {[
                { id: 'light' as const, label: 'Claro', Icon: Sun },
                { id: 'dark' as const, label: 'Escuro', Icon: Moon },
                { id: 'auto' as const, label: 'Automático', Icon: Monitor },
              ].map(({ id, label, Icon }) => {
                const active = themePreference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onChangeTheme(id);
                    }}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#87CEEB] text-[#123B5D] shadow-[0_4px_14px_rgba(59,130,181,0.28)]'
                        : 'text-[#3B82B5] hover:text-[#123B5D] hover:bg-white/70 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#3B82B5] dark:text-[#8EB6CC] mt-1.5">
              {themePreference === 'auto'
                ? 'Acompanha automaticamente o tema do seu aparelho.'
                : themePreference === 'light'
                ? 'Tema claro diurno com realce em azul celeste.'
                : 'Tema escuro com painéis translúcidos profundos.'}
            </p>
          </div>

          {/* 2. Posição do menu no mobile */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8]">
                <Smartphone className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB]" />
                <span>Posição do menu no mobile</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
              {[
                {
                  id: 'center' as const,
                  label: 'Centralizado',
                  hint: 'Padrão',
                  Icon: AlignCenter,
                },
                {
                  id: 'bottom' as const,
                  label: 'Inferior',
                  hint: 'Alternativa',
                  Icon: ArrowDownToLine,
                },
              ].map(({ id, label, hint, Icon }) => {
                const active = mobileMenuPosition === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onChangeMobileMenuPosition(id);
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#87CEEB] text-[#123B5D] shadow-[0_4px_14px_rgba(59,130,181,0.28)]'
                        : 'text-[#3B82B5] hover:text-[#123B5D] hover:bg-white/70 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                    <span
                      className={`text-[10px] font-medium ${
                        active ? 'text-[#123B5D]/75' : 'opacity-70'
                      }`}
                    >
                      · {hint}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#3B82B5] dark:text-[#8EB6CC] mt-1.5">
              Define onde o menu aparece em celulares. No tablet e notebook, o painel lateral é preservado.
            </p>
          </div>

          {/* 3. Áudio */}
          <div className="pt-1 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
            <div className="flex items-center justify-between gap-3 pt-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8]">
                  Efeitos Sonoros
                </div>
                <p className="text-[11px] text-[#3B82B5] dark:text-[#8EB6CC] mt-0.5">
                  Sons táteis de botões, dados e movimento.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleMuted}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isMuted
                    ? 'bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] border-[#3B82B5]/25 dark:border-[#87CEEB]/20'
                    : 'bg-[#87CEEB]/25 dark:bg-[#87CEEB]/20 text-[#123B5D] dark:text-white border-[#3B82B5]/35 dark:border-[#87CEEB]/40'
                }`}
              >
                {isMuted ? (
                  <>
                    <VolumeX className="w-4 h-4 shrink-0" />
                    <span>Silenciado</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>Ativado</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 mt-3 border-t border-[#3B82B5]/10 dark:border-[#87CEEB]/10">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8]">
                  Reiniciar a música
                </div>
                <p className="text-[11px] text-[#3B82B5] dark:text-[#8EB6CC] mt-0.5">
                  Quando a trilha terminar, ela volta ao começo sozinha.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleAutoRestart}
                aria-label="Reiniciar a música automaticamente"
                aria-pressed={autoRestart}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  autoRestart
                    ? 'bg-[#87CEEB]/25 dark:bg-[#87CEEB]/20 text-[#123B5D] dark:text-white border-[#3B82B5]/35 dark:border-[#87CEEB]/40'
                    : 'bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] border-[#3B82B5]/25 dark:border-[#87CEEB]/20'
                }`}
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>{autoRestart ? 'Ativado' : 'Desativado'}</span>
              </button>
            </div>
          </div>

          {/* 4. Links preservados do projeto (Vídeo de abertura & Versões) */}
          <div className="pt-3 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {onOpenIntroVideo && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onClose();
                  onOpenIntroVideo();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F4F9FC] hover:bg-[#E4F2FA] dark:bg-[#081726]/70 dark:hover:bg-[#123B5D]/60 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-xs font-semibold text-[#123B5D] dark:text-[#D5ECF8] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Video className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                <span>Vídeo de Abertura</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
                onOpenChangelog();
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F4F9FC] hover:bg-[#E4F2FA] dark:bg-[#081726]/70 dark:hover:bg-[#123B5D]/60 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-xs font-semibold text-[#123B5D] dark:text-[#D5ECF8] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileClock className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
              <span className="tabular-nums">Novidades (5) · v1.1.1.0</span>
            </button>
            <button
              type="button"
              onClick={() => { sounds.playClick(); setShowCredits(true); }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F4F9FC] hover:bg-[#E4F2FA] dark:bg-[#081726]/70 dark:hover:bg-[#123B5D]/60 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-xs font-semibold text-[#123B5D] dark:text-[#D5ECF8] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
              <span>Créditos</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex justify-end">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#87CEEB] hover:bg-[#72C3E6] active:scale-[0.98] text-[#123B5D] font-extrabold text-sm transition-all cursor-pointer shadow-[0_6px_18px_rgba(59,130,181,0.28)]"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
