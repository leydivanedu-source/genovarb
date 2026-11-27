import React, { useState } from 'react';
import {
  ChallengeCard,
  ChallengeCardOption,
  DiscussionOutcome,
  GameMode,
} from '../types/cards';
import { Player } from '../types/game';
import {
  DEFAULT_DISCUSSION_OUTCOMES,
  getCardResolutionOutcome,
} from '../constants/challengeCards';
import {
  CheckCircle2,
  HelpCircle,
  Users,
  Compass,
  ArrowRight,
  Eye,
  Minimize2,
  Maximize2,
  Lock,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface ChallengeCardModalProps {
  card: ChallengeCard;
  player: Player;
  triggerTileName?: string;
  gameMode?: GameMode;
  onResolve: (
    cardId: string,
    selectedOptionId?: string,
    note?: string,
    selectedOutcomeId?: string
  ) => void;
}

export const ChallengeCardModal: React.FC<ChallengeCardModalProps> = ({
  card,
  player,
  triggerTileName,
  gameMode = 'board_and_cards',
  onResolve,
}) => {
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [selectedOutcomeId, setSelectedOutcomeId] = useState<string | null>(
    card.type === 'open_discussion' ? card.discussionOutcomes?.[0]?.id || 'out_approved' : null
  );
  const [discussionNotes, setDiscussionNotes] = useState<string>('');
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const isCardsOnly = gameMode === 'cards_only';

  const selectedOption: ChallengeCardOption | undefined = card.options?.find(
    (opt) => opt.id === selectedOptionId
  );

  const outcomes: DiscussionOutcome[] =
    card.discussionOutcomes && card.discussionOutcomes.length > 0
      ? card.discussionOutcomes
      : DEFAULT_DISCUSSION_OUTCOMES;

  const selectedOutcome: DiscussionOutcome | undefined = outcomes.find(
    (o) => o.id === selectedOutcomeId
  );

  // Mantém a avaliação canônica disponível no estado
  getCardResolutionOutcome(card, selectedOptionId || undefined, selectedOutcomeId || undefined);

  const handleSelectOption = (optId: string) => {
    if (isSubmitting) return;
    sounds.playClick();
    setSelectedOptionId(optId);
  };

  const handleSelectOutcome = (outId: string) => {
    if (isSubmitting) return;
    sounds.playClick();
    setSelectedOutcomeId(outId);
  };

  const handleConfirmDecision = () => {
    if (isSubmitting) return;
    if (card.type === 'multiple_choice' && !selectedOptionId) return;

    setIsSubmitting(true);
    sounds.playCardSuccess();

    let note = '';
    if (card.type === 'multiple_choice') {
      note = selectedOption?.text || '';
    } else {
      const outcomeLabel = selectedOutcome?.label || 'Consenso da mesa';
      note = discussionNotes.trim()
        ? `${outcomeLabel} — ${discussionNotes.trim()}`
        : outcomeLabel;
    }

    setTimeout(() => {
      onResolve(
        card.id,
        selectedOptionId || undefined,
        note,
        selectedOutcomeId || undefined
      );
    }, 160);
  };

  const canConfirm =
    !isSubmitting &&
    (card.type === 'multiple_choice' ? selectedOptionId !== null : true);

  // Barra minimizada coerente com o HUD azul GENOVA
  if (isMinimized) {
    return (
      <div className="fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-40 pointer-events-auto select-none max-w-[92vw] sm:max-w-md w-full animate-slideUpSubtle">
        <div
          onClick={() => {
            sounds.playClick();
            setIsMinimized(false);
          }}
          className="p-3 sm:p-3.5 bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-xl border border-[#3B82B5]/35 dark:border-[#87CEEB]/35 rounded-2xl shadow-[0_16px_40px_rgba(18,59,93,0.24)] dark:shadow-[0_18px_42px_rgba(2,10,20,0.75)] flex items-center justify-between gap-3 cursor-pointer hover:border-[#3B82B5] dark:hover:border-[#87CEEB] transition-all group hover:scale-[1.01]"
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div
              className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/70 shadow-xs"
              style={{ backgroundColor: player.color.hex }}
            />
            <div className="truncate">
              <div className="text-[10px] text-[#3B82B5] dark:text-[#93C5DF] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="text-[#123B5D] dark:text-white">{player.name}</span>
                <span aria-hidden="true">·</span>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: card.categoryColor }}
                />
                <span className="truncate">{card.categoryName}</span>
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
            <span className="hidden sm:inline">Abrir Pergunta</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-card-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none overflow-y-auto ${
        isSubmitting ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
    >
      <div
        className={`relative w-full max-w-2xl rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] overflow-hidden flex flex-col max-h-[92vh] ${
          isSubmitting ? 'animate-modalExit' : 'animate-modalEnter'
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
              {triggerTileName && (
                <span className="hidden sm:inline truncate">
                  · Casa: <strong className="text-[#123B5D] dark:text-white">{triggerTileName}</strong>
                </span>
              )}
              {card.userRole && (
                <span
                  className={`px-2 py-0.5 rounded-md font-bold uppercase tracking-wider border ${
                    card.userRole === 'cliente'
                      ? 'bg-sky-500/15 border-sky-500/35 text-sky-800 dark:text-sky-200'
                      : 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  {card.userRole === 'cliente' ? 'Você como Cliente' : 'Você como Dono(a)'}
                </span>
              )}
            </div>
            <h2
              id="challenge-card-title"
              className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white tracking-tight leading-snug"
            >
              {card.title}
            </h2>
          </div>

          {/* Indicador do Jogador + Botão Minimizar */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 rounded-xl px-2.5 py-1.5">
              <div
                className="w-3.5 h-3.5 rounded-full border border-white/70 shadow-xs shrink-0"
                style={{ backgroundColor: player.color.hex }}
              />
              <div className="text-right">
                <div className="text-[9px] text-[#3B82B5] dark:text-[#93C5DF] font-mono leading-none">
                  Vez de
                </div>
                <div className="text-xs font-bold text-[#123B5D] dark:text-white leading-tight truncate max-w-[88px]">
                  {player.name}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setIsMinimized(true);
              }}
              title="Minimizar para ver o tabuleiro 3D"
              aria-label="Minimizar carta"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#F4F9FC] hover:bg-[#E4F2FA] dark:bg-[#081726]/80 dark:hover:bg-[#123B5D]/70 text-[#3B82B5] hover:text-[#123B5D] dark:text-[#87CEEB] dark:hover:text-white border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 transition-colors cursor-pointer flex items-center justify-center"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Conteúdo com Scroll */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar text-sm text-[#1F4E75] dark:text-[#D5ECF8]">
          {/* Situação na Empresa */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF]">
              <Compass className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB]" />
              <span>
                {card.userRole === 'cliente'
                  ? 'Situação como Cliente'
                  : card.userRole === 'dono'
                  ? 'Situação como Dono(a)'
                  : 'Situação na Empresa'}
              </span>
            </div>
            <p className="text-[#1F4E75] dark:text-[#D5ECF8] leading-relaxed text-xs sm:text-sm">
              {card.scenario}
            </p>
          </div>

          {/* Pergunta / Dilema */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#87CEEB]/16 dark:bg-[#123B5D]/65 border border-[#3B82B5]/30 dark:border-[#87CEEB]/30 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#87CEEB]">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>O Que Está Acontecendo?</span>
            </div>
            <p className="text-[#123B5D] dark:text-white font-bold text-xs sm:text-[15px] leading-snug">
              {card.challengeText}
            </p>
          </div>

          {/* Opções de Múltipla Escolha */}
          {card.type === 'multiple_choice' && card.options && (
            <div className="space-y-2.5 pt-0.5">
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                <span className="font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8]">
                  O que você escolhe fazer?
                </span>
                <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono flex items-center gap-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  {isCardsOnly
                    ? 'Você descobre se anda ou volta após responder'
                    : 'Os pontos são revelados após responder'}
                </span>
              </div>

              <div className="space-y-2">
                {card.options.map((opt, optIndex) => {
                  const isSelected = selectedOptionId === opt.id;
                  const optionLetters = ['A', 'B', 'C', 'D'];
                  const letter = optionLetters[optIndex] || `${optIndex + 1}`;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleSelectOption(opt.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB] ${
                        isSelected
                          ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/30 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm text-[#123B5D] dark:text-white'
                          : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:bg-[#E4F2FA] dark:hover:bg-[#123B5D]/60 hover:border-[#3B82B5]/35 dark:hover:border-[#87CEEB]/35 text-[#1F4E75] dark:text-[#D5ECF8] cursor-pointer'
                      } ${isSubmitting ? 'cursor-not-allowed opacity-75' : ''}`}
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div
                          className={`w-6 h-6 rounded-full border shrink-0 flex items-center justify-center font-mono font-bold text-xs transition-colors mt-0.5 ${
                            isSelected
                              ? 'bg-[#87CEEB] border-[#3B82B5] text-[#123B5D] shadow-xs'
                              : 'border-[#3B82B5]/25 dark:border-[#87CEEB]/25 bg-white dark:bg-[#0D2338] text-[#3B82B5] dark:text-[#93C5DF]'
                          }`}
                        >
                          {isSelected ? <CheckCircle2 className="w-3.5 h-3.5" /> : letter}
                        </div>
                        <div className="text-xs sm:text-sm leading-relaxed font-medium">
                          {opt.text}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Carta de Debate Aberto */}
          {card.type === 'open_discussion' && (
            <div className="space-y-3 pt-0.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" />
                  <span>Roda de Conversa (Debate em Grupo)</span>
                </span>
                <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono flex items-center gap-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  {isCardsOnly ? 'Casas secretas' : 'Pontos secretos'}
                </span>
              </div>

              {card.discussionGuide && (
                <div className="p-3.5 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-1.5">
                  <div className="text-xs font-bold text-[#123B5D] dark:text-white">
                    Perguntas para ajudar o grupo a pensar:
                  </div>
                  <ul className="text-xs text-[#28567B] dark:text-[#A9D1E8] space-y-1 list-disc list-inside">
                    {card.discussionGuide.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Escolha do consenso */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#123B5D] dark:text-[#D5ECF8]">
                  O que o grupo decidiu junto?
                </label>
                <div className="space-y-2">
                  {outcomes.map((out) => {
                    const isSelected = selectedOutcomeId === out.id;
                    return (
                      <button
                        key={out.id}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleSelectOutcome(out.id)}
                        className={`w-full text-left p-3 rounded-2xl border transition-all flex items-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB] ${
                          isSelected
                            ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/30 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm text-[#123B5D] dark:text-white'
                            : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:bg-[#E4F2FA] dark:hover:bg-[#123B5D]/60 text-[#1F4E75] dark:text-[#D5ECF8] cursor-pointer'
                        } ${isSubmitting ? 'cursor-not-allowed opacity-75' : ''}`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full border mt-0.5 shrink-0 flex items-center justify-center transition-colors ${
                            isSelected
                              ? 'bg-[#87CEEB] border-[#3B82B5] text-[#123B5D]'
                              : 'border-[#3B82B5]/30 dark:border-[#87CEEB]/25 bg-white dark:bg-[#0D2338]'
                          }`}
                        >
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#123B5D] dark:text-white">
                            {out.label}
                          </div>
                          <div className="text-[11px] text-[#28567B] dark:text-[#A9D1E8] mt-0.5 leading-snug">
                            {out.feedback}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Anotações */}
              <div>
                <label className="block text-xs font-semibold text-[#3B82B5] dark:text-[#93C5DF] mb-1.5">
                  Anotação do grupo sobre a decisão (opcional):
                </label>
                <textarea
                  value={discussionNotes}
                  onChange={(e) => setDiscussionNotes(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Ex.: O grupo decidiu aprovar a ideia com calma e fazer testes pequenos antes..."
                  maxLength={180}
                  rows={2}
                  className="w-full bg-white dark:bg-[#081726] border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 rounded-xl p-2.5 text-xs sm:text-sm text-[#123B5D] dark:text-white placeholder:text-[#3B82B5]/55 dark:placeholder:text-[#93C5DF]/45 focus:outline-none focus:border-[#3B82B5] dark:focus:border-[#87CEEB] resize-none font-sans"
                />
              </div>
            </div>
          )}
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
            disabled={!canConfirm}
            onClick={handleConfirmDecision}
            className={`min-h-[46px] py-2.5 px-5 sm:px-6 font-extrabold text-xs sm:text-sm rounded-xl transition-all flex items-center justify-center gap-2 ml-auto ${
              canConfirm
                ? 'bg-[#87CEEB] hover:bg-[#72C3E6] active:scale-[0.985] text-[#123B5D] shadow-[0_8px_22px_rgba(59,130,181,0.28)] cursor-pointer'
                : 'bg-slate-200/80 dark:bg-[#081726]/60 text-[#123B5D]/40 dark:text-[#93C5DF]/40 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 cursor-not-allowed'
            }`}
          >
            <span>{isSubmitting ? 'Salvando Resposta...' : 'Confirmar Minha Escolha'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};
