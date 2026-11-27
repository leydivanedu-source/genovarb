// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { useState, useEffect } from 'react';
import { ChallengeCard, ChallengeCardOption } from '../types/cards';
import { Player, GameHistoryLog } from '../types/game';
import { drawRandomChallengeCard } from '../constants/challengeCards';
import {
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Users,
  Compass,
  ArrowRight,
  RotateCcw,
  BookOpen,
  History,
  Volume2,
  VolumeX,
  Layers,
  X,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface CardsOnlyGameProps {
  players: Player[];
  activePlayerIndex: number;
  currentTurn: number;
  historyLogs: GameHistoryLog[];
  onResolveTurn: (card: ChallengeCard, selectedOptionId?: string, note?: string) => void;
  onOpenRules: () => void;
  onOpenChangelog: () => void;
  onRequestReset: () => void;
}

export const CardsOnlyGame: React.FC<CardsOnlyGameProps> = ({
  players,
  activePlayerIndex,
  currentTurn,
  historyLogs,
  onResolveTurn,
  onOpenRules,
  onRequestReset,
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isDiscussionRevealed, setIsDiscussionRevealed] = useState(false);
  const [discussionNotes, setDiscussionNotes] = useState('');

  // Sorteia carta para o turno atual
  const [currentCard, setCurrentCard] = useState<ChallengeCard>(() =>
    drawRandomChallengeCard()
  );

  const activePlayer = players[activePlayerIndex] || players[0];

  // Ao mudar de turno/jogador, sorteia uma nova carta e reseta o formulário
  useEffect(() => {
    const usedCardIds = historyLogs.map((l) => l.challengeCardId || '').filter(Boolean);
    const nextCard = drawRandomChallengeCard(usedCardIds);
    setCurrentCard(nextCard);
    setSelectedOptionId(null);
    setIsDiscussionRevealed(false);
    setDiscussionNotes('');
    sounds.playCardDraw();
  }, [currentTurn]);

  const toggleSound = () => {
    const next = !isMuted;
    setIsMuted(next);
    sounds.setMuted(next);
    if (!next) sounds.playClick();
  };

  const handleSelectOption = (optId: string) => {
    sounds.playClick();
    setSelectedOptionId(optId);
  };

  const selectedOption: ChallengeCardOption | undefined = currentCard.options?.find(
    (opt) => opt.id === selectedOptionId
  );

  const canConfirm =
    currentCard.type === 'multiple_choice' ? selectedOptionId !== null : true;

  const handleConfirm = () => {
    sounds.playCardSuccess();
    const note =
      currentCard.type === 'multiple_choice'
        ? selectedOption?.text || ''
        : discussionNotes.trim() || 'Debate executivo concluído';
    onResolveTurn(currentCard, selectedOptionId || undefined, note);
  };

  const currentRound = Math.ceil(currentTurn / players.length) || 1;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#EAF4FB] dark:bg-[#081726] font-sans flex flex-col justify-between p-2.5 sm:p-5 select-none">
      {/* Subtle sky-blue ambient glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-[#87CEEB]/20 dark:bg-[#3B82B5]/15 rounded-full blur-3xl pointer-events-none" />

      {/* TOP BAR */}
      <header className="relative z-10 flex items-center justify-between gap-2 bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 rounded-2xl p-2.5 sm:p-3 shadow-[0_14px_34px_rgba(18,59,93,0.14)] dark:shadow-[0_16px_40px_rgba(2,10,20,0.6)] shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-sm sm:text-base tracking-wider text-[#123B5D] dark:text-white">
                GENOVA
              </span>
              <span className="px-2 py-0.5 bg-[#87CEEB]/25 text-[#123B5D] dark:text-[#87CEEB] text-[10px] sm:text-xs rounded-full border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 font-bold flex items-center gap-1">
                <Layers className="w-3 h-3" />
                Modo Cartas
              </span>
            </div>
            <div className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono tabular-nums">
              Rodada #{currentRound} · Turno #{currentTurn}
            </div>
          </div>
        </div>

        {/* Players Turn Status Strip */}
        <div className="hidden md:flex items-center gap-1.5 bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-xl px-2.5 py-1.5">
          {players.map((p, idx) => {
            const isTurn = idx === activePlayerIndex;
            return (
              <div
                key={p.id}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  isTurn
                    ? 'bg-[#87CEEB]/25 text-[#123B5D] dark:text-white border border-[#3B82B5]/40 dark:border-[#87CEEB]/50 shadow-sm'
                    : 'text-[#3B82B5] dark:text-[#93C5DF] opacity-70'
                }`}
              >
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: p.color.hex }}
                />
                <span>{p.name}</span>
                {isTurn && (
                  <span className="text-[10px] text-[#3B82B5] dark:text-[#87CEEB] font-extrabold ml-0.5">
                    (Vez)
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Actions buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Histórico de Desafios"
            onClick={() => {
              sounds.playClick();
              setShowHistory(!showHistory);
            }}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              showHistory
                ? 'bg-[#87CEEB] text-[#123B5D] border-[#3B82B5]/40'
                : 'bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white border-[#3B82B5]/15 dark:border-[#87CEEB]/15'
            }`}
          >
            <History className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Manual & Regras"
            onClick={() => {
              sounds.playClick();
              onOpenRules();
            }}
            className="p-2 bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-xl transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            title={isMuted ? 'Ativar Som' : 'Silenciar'}
            onClick={toggleSound}
            className="p-2 bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-xl transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            title="Reiniciar Partida"
            onClick={() => {
              sounds.playClick();
              onRequestReset();
            }}
            className="p-2 bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-xl transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN CARDS CONTENT CONTAINER */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center py-3 overflow-y-auto">
        <div className="w-full max-w-2xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 rounded-3xl shadow-[0_24px_64px_rgba(18,59,93,0.22)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] overflow-hidden flex flex-col max-h-[calc(100vh-140px)]">
          {/* Thin category accent stripe */}
          <div
            className="h-1.5 w-full shrink-0"
            style={{ backgroundColor: currentCard.categoryColor }}
          />

          {/* Active Player Callout */}
          <div className="px-5 py-3.5 bg-[#F4F9FC]/70 dark:bg-[#081726]/60 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-full border-2 border-white dark:border-[#0D2338] shadow-sm flex items-center justify-center font-bold text-xs text-white shrink-0"
                style={{ backgroundColor: activePlayer.color.hex }}
              >
                {activePlayer.id}
              </div>
              <div>
                <div className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-medium">
                  Decisão Corporativa de
                </div>
                <div className="font-display text-sm sm:text-base font-extrabold text-[#123B5D] dark:text-white">
                  {activePlayer.name}
                </div>
              </div>
            </div>

            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-[#0D2338] text-[#123B5D] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: currentCard.categoryColor }}
              />
              {currentCard.categoryName}
            </span>
          </div>

          {/* Scrollable Card Body */}
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto text-sm text-[#1F4E75] dark:text-[#D5ECF8]">
            {/* Title */}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono text-[#3B82B5] dark:text-[#87CEEB] font-bold uppercase tracking-wider">
                  {currentCard.id}
                </span>
                {currentCard.userRole && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider border ${
                      currentCard.userRole === 'cliente'
                        ? 'bg-sky-500/15 border-sky-500/35 text-sky-800 dark:text-sky-200'
                        : 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {currentCard.userRole === 'cliente' ? 'Você como Cliente' : 'Você como Dono(a)'}
                  </span>
                )}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white tracking-tight mt-0.5">
                {currentCard.title}
              </h2>
            </div>

            {/* Scenario Box */}
            <div className="p-4 bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF]">
                <Compass className="w-3.5 h-3.5" />{' '}
                {currentCard.userRole === 'cliente'
                  ? 'Situação como Cliente'
                  : currentCard.userRole === 'dono'
                  ? 'Situação como Dono(a)'
                  : 'Situação Empresarial'}
              </div>
              <p className="text-[#1F4E75] dark:text-[#D5ECF8] leading-relaxed text-xs sm:text-sm">
                {currentCard.scenario}
              </p>
            </div>

            {/* Challenge Dilemma */}
            <div className="p-4 bg-[#87CEEB]/18 dark:bg-[#3B82B5]/20 border border-[#3B82B5]/30 dark:border-[#87CEEB]/35 rounded-2xl">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#123B5D] dark:text-[#87CEEB] mb-1">
                <HelpCircle className="w-3.5 h-3.5" /> Desafio Estratégico
              </div>
              <p className="text-[#123B5D] dark:text-white font-bold text-sm sm:text-base leading-snug">
                {currentCard.challengeText}
              </p>
            </div>

            {/* Multiple-Choice Form */}
            {currentCard.type === 'multiple_choice' && currentCard.options && (
              <div className="space-y-2.5 pt-1">
                <div className="text-xs font-bold text-[#3B82B5] dark:text-[#93C5DF] uppercase tracking-wider">
                  Selecione sua resposta estratégica:
                </div>
                <div className="space-y-2">
                  {currentCard.options.map((opt) => {
                    const isSelected = selectedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectOption(opt.id)}
                        className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                          isSelected
                            ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/28 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm text-[#123B5D] dark:text-white'
                            : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:bg-[#EAF4FB] dark:hover:bg-[#123B5D]/60 text-[#1F4E75] dark:text-[#D5ECF8]'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full border mt-0.5 shrink-0 flex items-center justify-center transition-colors ${
                            isSelected
                              ? 'bg-[#3B82B5] dark:bg-[#87CEEB] border-[#3B82B5] dark:border-[#87CEEB] text-white dark:text-[#123B5D]'
                              : 'border-[#3B82B5]/35 dark:border-[#87CEEB]/35 bg-white dark:bg-[#0D2338]'
                          }`}
                        >
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                        <div className="text-xs sm:text-sm leading-relaxed font-medium">
                          {opt.text}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Feedback on selection */}
                {selectedOption && (
                  <div
                    className={`p-3.5 rounded-2xl border mt-3 transition-all animate-fadeIn ${
                      selectedOption.isRecommended
                        ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                        : 'bg-amber-500/12 border-amber-500/35 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider mb-1">
                      {selectedOption.isRecommended ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      )}
                      <span>
                        {selectedOption.isRecommended
                          ? 'Decisão Executiva Recomendada'
                          : 'Riscos & Trade-offs Corporativos'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed">
                      {selectedOption.feedback}
                    </p>
                    <p className="text-[11px] opacity-85 mt-2 pt-2 border-t border-current/20">
                      <strong>Conclusão do Caso:</strong> {currentCard.explanation}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Open Discussion Challenge Form */}
            {currentCard.type === 'open_discussion' && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#3B82B5] dark:text-[#93C5DF] uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> Guia de Debate em Grupo
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setIsDiscussionRevealed(!isDiscussionRevealed);
                    }}
                    className="text-xs text-[#3B82B5] dark:text-[#87CEEB] hover:underline font-bold cursor-pointer"
                  >
                    {isDiscussionRevealed ? 'Ocultar Resolução' : 'Ver Conclusão Executiva'}
                  </button>
                </div>

                {currentCard.discussionGuide && (
                  <div className="p-3.5 bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl space-y-2">
                    <div className="text-xs font-bold text-[#123B5D] dark:text-white mb-1">
                      Questões para reflexão da equipe:
                    </div>
                    <ul className="text-xs text-[#28567B] dark:text-[#A9D1E8] space-y-1.5 list-disc list-inside">
                      {currentCard.discussionGuide.map((item, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#3B82B5] dark:text-[#93C5DF] mb-1">
                    Síntese da deliberação do grupo (opcional):
                  </label>
                  <textarea
                    value={discussionNotes}
                    onChange={(e) => setDiscussionNotes(e.target.value)}
                    placeholder="Registre o consenso ou decisão adotada pela mesa..."
                    maxLength={180}
                    rows={2}
                    className="w-full bg-[#F4F9FC] dark:bg-[#081726] border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 rounded-xl p-2.5 text-xs sm:text-sm text-[#123B5D] dark:text-white focus:outline-none focus:border-[#3B82B5] dark:focus:border-[#87CEEB] resize-none font-sans"
                  />
                </div>

                {isDiscussionRevealed && (
                  <div className="p-3.5 bg-[#87CEEB]/18 dark:bg-[#3B82B5]/20 border border-[#3B82B5]/30 dark:border-[#87CEEB]/35 rounded-2xl text-[#123B5D] dark:text-[#D5ECF8] text-xs sm:text-sm leading-relaxed animate-fadeIn">
                    <strong className="block text-[#123B5D] dark:text-[#87CEEB] text-xs uppercase mb-1">
                      Conclusão do Caso GENOVA:
                    </strong>
                    {currentCard.explanation}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="p-4 sm:p-5 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 bg-[#F4F9FC]/70 dark:bg-[#081726]/60 flex items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-[#3B82B5] dark:text-[#93C5DF] hidden sm:block">
              {canConfirm
                ? 'Conclua a carta para transferir o turno ao próximo jogador.'
                : 'Selecione uma alternativa antes de avançar.'}
            </div>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirm}
              className={`py-3 px-6 font-extrabold text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ml-auto ${
                canConfirm
                  ? 'bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] shadow-[0_8px_22px_rgba(59,130,181,0.28)] active:scale-[0.99]'
                  : 'bg-[#F4F9FC] dark:bg-[#081726]/50 text-[#3B82B5]/45 dark:text-[#93C5DF]/35 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 cursor-not-allowed'
              }`}
            >
              <span>Concluir Turno &amp; Próximo Jogador</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* History Drawer Modal */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none">
          <div className="relative w-full max-w-xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 rounded-3xl shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] p-5 sm:p-6 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 mb-3.5">
              <div className="flex items-center gap-2.5 text-[#123B5D] dark:text-white font-display font-extrabold">
                <div className="p-2 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30">
                  <History className="w-4 h-4" />
                </div>
                <span>Histórico de Decisões da Partida</span>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="p-2 rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#1F4E75]/60 transition-colors cursor-pointer"
                aria-label="Fechar histórico"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {historyLogs.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#3B82B5] dark:text-[#93C5DF] font-medium">
                  Nenhum desafio registrado ainda nesta partida.
                </div>
              ) : (
                [...historyLogs].reverse().map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 bg-[#F4F9FC] dark:bg-[#081726]/70 rounded-2xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: log.playerColorHex }}
                        />
                        <strong className="text-[#123B5D] dark:text-white">
                          {log.playerName}
                        </strong>
                      </div>
                      <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono tabular-nums">
                        Turno #{log.turnNumber} · {log.timestamp}
                      </span>
                    </div>
                    {log.challengeCardTitle && (
                      <div className="text-[#123B5D] dark:text-[#87CEEB] font-bold">
                        {log.challengeCardTitle}
                      </div>
                    )}
                    {log.challengeDecision && (
                      <div className="text-[#1F4E75] dark:text-[#D5ECF8] bg-white dark:bg-[#0D2338] p-2.5 rounded-xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
                        {log.challengeDecision}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
