import React from 'react';
import { Player, BoardTile, GameMode } from '../types/game';
import { Trophy, Award, MapPin, Building2, Heart, X } from 'lucide-react';
import { CompanyOwnershipState } from '../types/company';
import { getOverallPlayerStatusInfo } from '../constants/needs';
import { formatCurrencyCents } from '../utils/currency';

interface LiveLeaderboardProps {
  players: Player[];
  activePlayerId: number;
  gameMode: GameMode;
  getTile: (id: string) => BoardTile;
  companyOwnership?: CompanyOwnershipState;
  variant?: 'sidebar' | 'overlay';
  onClose?: () => void;
}

export const LiveLeaderboard: React.FC<LiveLeaderboardProps> = ({
  players,
  activePlayerId,
  getTile,
  companyOwnership,
  variant = 'sidebar',
  onClose,
}) => {
  const isSidebar = variant === 'sidebar';

  return (
    <section
      aria-label="Placar do jogo"
      className={`w-full flex flex-col min-h-0 bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-xl border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 shadow-[0_14px_34px_rgba(18,59,93,0.16)] dark:shadow-[0_16px_40px_rgba(2,10,20,0.6)] pointer-events-auto select-none animate-modalEnter ${
        isSidebar
          ? 'h-full rounded-2xl p-3'
          : 'rounded-2xl p-2.5 sm:p-3 max-h-full'
      }`}
    >
      {/* Cabeçalho do Placar */}
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 shrink-0">
            <Trophy className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="font-display font-extrabold text-xs tracking-wider uppercase text-[#123B5D] dark:text-white truncate">
              Placar do Jogo
            </h2>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#3B82B5] dark:text-[#87CEEB] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 shrink-0">
              {players.length}
            </span>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar placar"
            title="Recolher placar"
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Lista de Jogadores com rolagem interna protegida */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5 custom-scrollbar">
        {players.map((p) => {
          const isTurn = p.id === activePlayerId;
          const tile = getTile(p.positionTileId || '0');
          const ownedCount = companyOwnership
            ? Object.values(companyOwnership).filter((ownerId) => ownerId === p.id).length
            : 0;
          const statusInfo = getOverallPlayerStatusInfo(p);
          const healthVal = p.needs?.health ?? 100;
          const isHealthCritical = healthVal <= 30;
          const isHealthWarning = !isHealthCritical && (healthVal <= 60 || statusInfo.hasRiskAlert);

          return (
            <div
              key={p.id}
              className={`p-2 rounded-xl border transition-colors flex flex-col gap-1.5 ${
                isTurn
                  ? 'bg-[#87CEEB]/20 dark:bg-[#123B5D]/85 border-[#3B82B5]/55 dark:border-[#87CEEB]/60 shadow-sm'
                  : 'bg-[#F4F9FC]/90 dark:bg-[#081726]/65 border-[#3B82B5]/12 dark:border-[#87CEEB]/12'
              }`}
            >
              {/* Linha 1: Cor, Nome, Tag da Vez e Saúde/Internação */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white/80 shadow-sm"
                    style={{ backgroundColor: p.color.hex }}
                  />
                  <span
                    title={p.name}
                    className={`text-xs font-bold truncate ${
                      isTurn ? 'text-[#123B5D] dark:text-white' : 'text-[#1F4E75] dark:text-[#D5ECF8]'
                    }`}
                  >
                    {p.name}
                  </span>
                  {isTurn && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-extrabold uppercase tracking-wider bg-[#3B82B5] dark:bg-[#87CEEB] text-white dark:text-[#0D2338] shrink-0">
                      VEZ
                    </span>
                  )}
                </div>

                <div className="shrink-0">
                  {p.hospitalization?.isHospitalized ? (
                    <span className="px-1.5 py-0.5 text-[9px] font-bold font-mono rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/40 animate-pulse">
                      HOSPITAL ({p.hospitalization.turnsRemaining}T)
                    </span>
                  ) : (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold font-mono rounded-md inline-flex items-center gap-1 border tabular-nums ${
                        isHealthCritical
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                          : isHealthWarning
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                          : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      <Heart className="w-2.5 h-2.5 fill-current shrink-0" />
                      {healthVal}%
                    </span>
                  )}
                </div>
              </div>

              {/* Linha 2: Saldo (§), Dívida Médica, Empresas e Pontuação */}
              <div className="flex items-center justify-between gap-1.5 flex-wrap font-mono text-[10px] tabular-nums">
                <div className="flex items-center gap-1 flex-wrap">
                  <span
                    className="px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold"
                    title="Saldo em caixa"
                  >
                    {formatCurrencyCents(p.cash ?? 0)}
                  </span>
                  {p.medicalDebt > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-300 border border-rose-500/35 font-bold"
                      title="Dívida médica pendente"
                    >
                      -{formatCurrencyCents(p.medicalDebt)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  {ownedCount > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded-md bg-[#87CEEB]/20 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 font-bold inline-flex items-center gap-0.5"
                      title="Empresas próprias"
                    >
                      <Building2 className="w-2.5 h-2.5 shrink-0" />
                      {ownedCount}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-bold border ${
                      (p.score ?? 0) < 0
                        ? 'bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/35'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                    }`}
                    title="Pontuação corporativa"
                  >
                    <Award className="w-2.5 h-2.5 shrink-0" />
                    {p.score ?? 0}
                  </span>
                </div>
              </div>

              {/* Linha 3: Casa Atual e Voltas */}
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#3B82B5] dark:text-[#93C5DF]">
                <div className="flex items-center gap-1 min-w-0 flex-1">
                  <MapPin className="w-3 h-3 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                  <span className="font-bold text-[#123B5D] dark:text-[#D5ECF8] shrink-0">
                    #{tile.id}
                  </span>
                  <span className="truncate opacity-90" title={tile.name}>
                    {tile.name}
                  </span>
                </div>
                <span className="font-bold text-[#123B5D] dark:text-[#87CEEB] shrink-0 tabular-nums">
                  {p.lapsCompleted} {p.lapsCompleted === 1 ? 'volta' : 'voltas'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
