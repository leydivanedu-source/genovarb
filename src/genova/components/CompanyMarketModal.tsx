import React, { useState } from 'react';
import {
  CompanyOwnershipState,
  CompanyPlacementsState,
} from '../types/company';
import { Player } from '../types/game';
import { COMPANIES_CATALOG } from '../constants/companies';
import {
  Building2,
  X,
  CheckCircle2,
  User,
  MapPin,
  Calendar,
  Sparkles,
  ShieldCheck,
  Lock,
  Award,
  Info,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';
import {
  calculateNetWorth,
  evaluateCompanyAcquisitionStatus,
  COMPANY_REQUIREMENTS_MAP,
  SEASONAL_AVAILABILITY_CONFIG,
  MARKET_EVENTS_CONFIG,
} from '../constants/companyRequirements';
import { formatCurrencyCents } from '../utils/currency';

interface CompanyMarketModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyOwnership: CompanyOwnershipState;
  companyPlacements: CompanyPlacementsState;
  players: Player[];
  activePlayerId: number;
  currentSeason?: number;
  activatedEvents?: string[];
}

export const CompanyMarketModal: React.FC<CompanyMarketModalProps> = ({
  isOpen,
  onClose,
  companyOwnership,
  companyPlacements,
  players,
  activePlayerId,
  currentSeason = 1,
  activatedEvents = [],
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'available' | 'mine'>('all');
  const [isClosing, setIsClosing] = useState(false);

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

  const activePlayer = players.find((p) => p.id === activePlayerId) || players[0];
  const activeNetWorth = activePlayer
    ? calculateNetWorth(activePlayer, companyOwnership)
    : 0;

  const companiesWithStatus = COMPANIES_CATALOG.map((comp) => {
    const ownerId = companyOwnership[comp.id];
    const ownerPlayer =
      ownerId !== null && ownerId !== undefined
        ? players.find((p) => p.id === ownerId) || null
        : null;
    const tileId = companyPlacements[comp.id] || '—';

    const acqStatus = activePlayer
      ? evaluateCompanyAcquisitionStatus(
          comp,
          activePlayer,
          companyOwnership,
          currentSeason,
          activatedEvents
        )
      : null;

    const requirements = COMPANY_REQUIREMENTS_MAP[comp.id] || [];
    const seasonRule = SEASONAL_AVAILABILITY_CONFIG[comp.id];

    return {
      ...comp,
      ownerId,
      ownerPlayer,
      tileId,
      isOwnedByMe: ownerId === activePlayerId,
      isAvailable: ownerId === null,
      acqStatus,
      requirements,
      seasonRule,
    };
  });

  const filteredCompanies = companiesWithStatus.filter((c) => {
    if (filterTab === 'available') return c.isAvailable;
    if (filterTab === 'mine') return c.isOwnedByMe;
    return true;
  });

  const totalAvailable = companiesWithStatus.filter((c) => c.isAvailable).length;
  const myOwnedCount = companiesWithStatus.filter((c) => c.isOwnedByMe).length;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none ${
        isClosing ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-market-title"
    >
      <div
        className={`relative w-full max-w-3xl rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] p-5 sm:p-6 text-[#123B5D] dark:text-white flex flex-col max-h-[90vh] overflow-hidden ${
          isClosing ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 pb-3.5 mb-3.5 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 shrink-0">
              <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] uppercase tracking-wider text-[#3B82B5] dark:text-[#87CEEB] font-bold">
                  Mercado de Empresas
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#87CEEB]/20 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Temporada {currentSeason}
                </span>
              </div>
              <h2
                id="company-market-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white leading-tight truncate"
              >
                Catálogo Corporativo &amp; Requisitos
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            className="p-2 rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#1F4E75]/60 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB]"
            title="Fechar Menu"
            aria-label="Fechar mercado de empresas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Resumo do Jogador da Vez & Temporada */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl text-xs mb-3.5 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activePlayer?.color.hex }}
            />
            <span className="font-extrabold text-[#123B5D] dark:text-white">
              {activePlayer?.name}:
            </span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold">
              {formatCurrencyCents(activePlayer?.cash ?? 0)} caixa
            </span>
            <span className="text-[#3B82B5]/50 dark:text-[#93C5DF]/40">·</span>
            <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300 font-bold flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              {formatCurrencyCents(activeNetWorth)} pat. líquido
            </span>
          </div>

          <div className="flex items-center justify-start sm:justify-end gap-2 text-[#28567B] dark:text-[#A9D1E8] flex-wrap">
            <span>
              Voltas:{' '}
              <strong className="font-mono tabular-nums text-[#123B5D] dark:text-white">
                {activePlayer?.lapsCompleted || 0}
              </strong>
            </span>
            <span className="text-[#3B82B5]/40">·</span>
            <span>
              Empresas:{' '}
              <strong className="font-mono tabular-nums text-[#123B5D] dark:text-white">
                {myOwnedCount}
              </strong>
            </span>
            <span className="text-[#3B82B5]/40">·</span>
            <span>
              Disponíveis:{' '}
              <strong className="font-mono tabular-nums text-[#3B82B5] dark:text-[#87CEEB]">
                {totalAvailable} / 12
              </strong>
            </span>
          </div>

          {/* Eventos de Mercado Ativos */}
          {activatedEvents.length > 0 && (
            <div className="col-span-1 sm:col-span-2 pt-2 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-center gap-1.5 flex-wrap text-[11px] text-[#123B5D] dark:text-[#87CEEB]">
              <Sparkles className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
              <span className="font-semibold">Eventos Ativos:</span>
              {activatedEvents.map((evId) => {
                const evDef = MARKET_EVENTS_CONFIG.find((m) => m.id === evId);
                return (
                  <span
                    key={evId}
                    className="px-2 py-0.5 rounded-md bg-[#87CEEB]/20 border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 text-[10px] font-bold"
                  >
                    {evDef?.name || evId}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Filtros por Abas */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl mb-3.5 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setFilterTab('all');
            }}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
              filterTab === 'all'
                ? 'bg-[#87CEEB] text-[#123B5D] font-extrabold shadow-sm'
                : 'text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white font-semibold'
            }`}
          >
            Todas (12)
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setFilterTab('available');
            }}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
              filterTab === 'available'
                ? 'bg-[#87CEEB] text-[#123B5D] font-extrabold shadow-sm'
                : 'text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white font-semibold'
            }`}
          >
            Disponíveis ({totalAvailable})
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setFilterTab('mine');
            }}
            className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
              filterTab === 'mine'
                ? 'bg-[#87CEEB] text-[#123B5D] font-extrabold shadow-sm'
                : 'text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white font-semibold'
            }`}
          >
            Minhas ({myOwnedCount})
          </button>
        </div>

        {/* Lista de Empresas com Scroll */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {filteredCompanies.length === 0 ? (
            <div className="p-8 text-center text-[#3B82B5] dark:text-[#93C5DF] text-xs font-medium">
              Nenhuma empresa encontrada neste filtro.
            </div>
          ) : (
            filteredCompanies.map((comp) => {
              const tierBadge =
                comp.tier === 'premium'
                  ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
                  : comp.tier === 'intermediate'
                  ? 'bg-[#87CEEB]/20 text-[#123B5D] dark:text-[#87CEEB] border-[#3B82B5]/30 dark:border-[#87CEEB]/35'
                  : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';

              const meetsReqs = comp.acqStatus?.meetsRequirements ?? true;
              const isSeasonAvailable = comp.acqStatus?.isAvailableSeason ?? true;

              return (
                <div
                  key={comp.id}
                  className="p-3.5 rounded-2xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 bg-[#F4F9FC] dark:bg-[#081726]/70 hover:border-[#3B82B5]/35 dark:hover:border-[#87CEEB]/35 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  {/* Dados Básicos */}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-[#123B5D] dark:text-white text-sm sm:text-base">
                        {comp.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono tabular-nums font-bold uppercase border ${tierBadge}`}
                      >
                        {formatCurrencyCents(comp.basePrice)} · {comp.tier}
                      </span>
                      {comp.seasonRule && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border bg-white dark:bg-[#0D2338] text-[#3B82B5] dark:text-[#93C5DF] border-[#3B82B5]/20 dark:border-[#87CEEB]/20">
                          {comp.seasonRule.label}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[#28567B] dark:text-[#A9D1E8] flex-wrap">
                      <span>
                        Categoria:{' '}
                        <strong className="text-[#123B5D] dark:text-[#87CEEB]">
                          {comp.categoryLabel}
                        </strong>
                      </span>
                      <span className="opacity-50">·</span>
                      <span>
                        Tipo:{' '}
                        <strong className="text-[#123B5D] dark:text-white">
                          {comp.businessType}
                        </strong>
                      </span>
                      <span className="opacity-50">·</span>
                      <span>
                        Setor:{' '}
                        <strong className="text-[#123B5D] dark:text-[#D5ECF8]">
                          {comp.sector}
                        </strong>
                      </span>
                      <span className="opacity-50">·</span>
                      <span className="flex items-center gap-1 font-mono tabular-nums">
                        <MapPin className="w-3 h-3 text-[#3B82B5] dark:text-[#87CEEB]" />
                        Casa #{comp.tileId}
                      </span>
                    </div>

                    {/* Tags de Requisitos de Aquisição */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      {comp.requirements.length === 0 ? (
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Sem requisitos adicionais
                        </span>
                      ) : (
                        comp.requirements.map((req, reqIdx) => (
                          <span
                            key={reqIdx}
                            className={`px-2 py-0.5 rounded-md text-[11px] border flex items-center gap-1 font-medium ${
                              comp.acqStatus?.evaluations[reqIdx]?.fulfilled
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                : 'bg-white dark:bg-[#0D2338] text-[#28567B] dark:text-[#93C5DF] border-[#3B82B5]/20 dark:border-[#87CEEB]/20'
                            }`}
                          >
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            {req.description}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Estado de Propriedade & Disponibilidade */}
                  <div className="flex flex-col md:items-end gap-1.5 shrink-0">
                    {comp.ownerPlayer ? (
                      <div
                        className="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 bg-white dark:bg-[#0D2338] text-[#123B5D] dark:text-white"
                        style={{
                          borderColor: `${comp.ownerPlayer.color.hex}65`,
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: comp.ownerPlayer.color.hex }}
                        />
                        <User className="w-3.5 h-3.5 opacity-70" />
                        Propriedade de {comp.ownerPlayer.name}
                      </div>
                    ) : !isSeasonAvailable ? (
                      <div className="px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        Sazonal (Temporada {comp.seasonRule?.minSeason || 2}+)
                      </div>
                    ) : meetsReqs ? (
                      <div className="px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-mono tabular-nums text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Disponível ({formatCurrencyCents(comp.basePrice)})
                      </div>
                    ) : (
                      <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D2338] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-[#28567B] dark:text-[#A9D1E8] text-xs font-bold flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        Requisitos Pendentes
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé */}
        <div className="pt-3.5 mt-3.5 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#28567B] dark:text-[#A9D1E8] shrink-0">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
            <span>
              Negociações ativas nas Corretoras (#7, #17 e #27): revenda P2P ou recompra com 20% de deságio.
            </span>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            className="px-5 py-2.5 bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] rounded-xl font-extrabold transition-all shadow-[0_6px_18px_rgba(59,130,181,0.24)] cursor-pointer text-xs self-end sm:self-auto"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
