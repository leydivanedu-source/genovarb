import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Cross,
  Heart,
  HeartPulse,
  Moon,
  ShoppingBag,
  Smile,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { Player, PlayerNeeds } from '../types/game';
import { CompanyOwnershipState } from '../types/company';
import {
  RECOVERY_OPTIONS_CATALOG,
  RecoveryOption,
  clampNeed,
  getOverallPlayerStatusInfo,
  getNeedConditionLevel,
  getConditionLabel,
} from '../constants/needs';
import { COMPANIES_MAP } from '../constants/companies';
import { formatCurrencyCents, percentageFloorCents } from '../utils/currency';
import { sounds } from '../audio/soundEffects';

interface NeedsRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: Player;
  currentDistrictId: string;
  companyOwnership: CompanyOwnershipState;
  onConfirmRecovery: (option: RecoveryOption, isOwner: boolean) => void;
}

export const NeedsRecoveryModal: React.FC<NeedsRecoveryModalProps> = ({
  isOpen,
  onClose,
  player,
  currentDistrictId,
  companyOwnership,
  onConfirmRecovery,
}) => {
  const [selectedOption, setSelectedOption] = useState<RecoveryOption | null>(null);
  const [filterMode, setFilterMode] = useState<'current_district' | 'all'>('current_district');

  if (!isOpen) return null;

  const statusInfo = getOverallPlayerStatusInfo(player);

  // Filtra opções pelo distrito atual ou permite visualizar todas as 4 áreas
  const districtOptions =
    currentDistrictId === 'central'
      ? RECOVERY_OPTIONS_CATALOG
      : RECOVERY_OPTIONS_CATALOG.filter((opt) => opt.districtId === currentDistrictId);

  const displayedOptions =
    filterMode === 'all' ? RECOVERY_OPTIONS_CATALOG : districtOptions;

  const checkIsOwner = (opt: RecoveryOption): boolean => {
    if (!opt.companyId) return false;
    return companyOwnership[opt.companyId] === player.id;
  };

  const calculateFinalPrice = (opt: RecoveryOption): number => {
    const isOwner = checkIsOwner(opt);
    return isOwner ? percentageFloorCents(opt.cost, 70) : opt.cost;
  };

  const canAcquireOption = (opt: RecoveryOption): boolean => {
    const finalCost = calculateFinalPrice(opt);
    // Atendimento de saúde nunca é negado por falta de dinheiro (gera dívida médica do restante)
    if (opt.districtId === 'saude') return true;
    return player.cash >= finalCost;
  };

  const getDistrictName = (distId: string): string => {
    switch (distId) {
      case 'servicos_comercio':
        return 'Serviços e comércio (Alimentação)';
      case 'saude':
        return 'Saúde (Recuperação de Saúde)';
      case 'lazer':
        return 'Lazer (Felicidade)';
      case 'dia_a_dia':
        return 'Dia a dia (Descanso, Cansaço e Sono)';
      default:
        return 'Marco Zero / Acesso Geral';
    }
  };

  const needsDisplay: {
    key: keyof PlayerNeeds;
    label: string;
    val: number;
    Icon: React.ComponentType<{ className?: string }>;
    barColor: string;
  }[] = [
    {
      key: 'health',
      label: 'Saúde',
      val: player.needs?.health ?? 100,
      Icon: Heart,
      barColor: 'bg-emerald-500',
    },
    {
      key: 'hunger',
      label: 'Fome',
      val: player.needs?.hunger ?? 0,
      Icon: Utensils,
      barColor: 'bg-amber-500',
    },
    {
      key: 'fatigue',
      label: 'Cansaço',
      val: player.needs?.fatigue ?? 0,
      Icon: Zap,
      barColor: 'bg-sky-500',
    },
    {
      key: 'happiness',
      label: 'Felicidade',
      val: player.needs?.happiness ?? 100,
      Icon: Smile,
      barColor: 'bg-[#3B82B5] dark:bg-[#87CEEB]',
    },
    {
      key: 'sleepiness',
      label: 'Sono',
      val: player.needs?.sleepiness ?? 0,
      Icon: Moon,
      barColor: 'bg-indigo-500',
    },
  ];

  const getNeedLabel = (key: string): string => {
    switch (key) {
      case 'health':
        return 'Saúde';
      case 'hunger':
        return 'Fome';
      case 'fatigue':
        return 'Cansaço';
      case 'happiness':
        return 'Felicidade';
      case 'sleepiness':
        return 'Sono';
      default:
        return key;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm animate-fadeIn select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="needs-recovery-title"
    >
      <div className="relative w-full max-w-2xl rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] overflow-hidden flex flex-col max-h-[92vh] animate-modalEnter">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 sm:py-5 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 shrink-0">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-[#3B82B5]/20 dark:ring-white/20"
                  style={{ backgroundColor: player.color.hex }}
                />
                <h2
                  id="needs-recovery-title"
                  className="font-display text-base sm:text-xl font-extrabold text-[#123B5D] dark:text-white tracking-tight truncate"
                >
                  Necessidades, Saúde &amp; Recuperação — {player.name}
                </h2>
              </div>
              <p className="text-xs text-[#3B82B5] dark:text-[#93C5DF] mt-0.5 truncate">
                Área Atual:{' '}
                <span className="text-[#123B5D] dark:text-[#87CEEB] font-bold">
                  {getDistrictName(currentDistrictId)}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="p-2 rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#1F4E75]/60 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB]"
            title="Fechar"
            aria-label="Fechar janela de necessidades"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Status & Hospitalization / Financial Summary Banner */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] uppercase font-bold tracking-wider text-[#3B82B5] dark:text-[#93C5DF]">
                  Condição Geral:
                </span>
                <span
                  className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${statusInfo.badgeBg} ${statusInfo.badgeText}`}
                >
                  {statusInfo.statusText}
                </span>
              </div>
              {statusInfo.hasRiskAlert && (
                <p className="text-xs text-amber-700 dark:text-amber-300 font-medium flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>{statusInfo.alertText}</span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-4 text-right self-end sm:self-center shrink-0">
              <div>
                <p className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-medium">
                  Saldo em Caixa
                </p>
                <p className="text-base sm:text-lg font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyCents(player.cash)}
                </p>
              </div>
              <div className="pl-4 border-l border-[#3B82B5]/20 dark:border-[#87CEEB]/20">
                <p className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-medium">
                  Dívida Médica
                </p>
                <p
                  className={`text-base sm:text-lg font-mono tabular-nums font-extrabold ${
                    player.medicalDebt > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-[#3B82B5]/60 dark:text-[#93C5DF]/50'
                  }`}
                >
                  {formatCurrencyCents(player.medicalDebt || 0)}
                </p>
              </div>
            </div>
          </div>

          {/* 5 Indicator Progress Bars */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#123B5D] dark:text-white">
                Cinco Indicadores do Personagem (Escala 0 a 100)
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-[#3B82B5] dark:text-[#93C5DF]">
                Fin. Turno: Fome +10 · Cansaço +8 · Felicidade -5 · Sono +10
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {needsDisplay.map((nd) => {
                const cond = getNeedConditionLevel(nd.key, nd.val);
                const condLabel = getConditionLabel(cond);
                const IconComponent = nd.Icon;
                const condBadgeClass =
                  cond === 'critica'
                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35'
                    : cond === 'grave'
                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
                    : cond === 'atencao'
                    ? 'bg-[#87CEEB]/20 text-[#123B5D] dark:text-[#87CEEB] border-[#3B82B5]/30 dark:border-[#87CEEB]/35'
                    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';

                return (
                  <div
                    key={nd.key}
                    className="p-3 rounded-xl bg-white dark:bg-[#0D2338]/90 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#123B5D] dark:text-white flex items-center gap-1.5">
                        <IconComponent className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB]" />
                        {nd.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${condBadgeClass}`}
                        >
                          {condLabel}
                        </span>
                        <span className="text-xs font-mono tabular-nums font-extrabold text-[#123B5D] dark:text-white">
                          {nd.val}/100
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-[#3B82B5]/15 dark:bg-[#87CEEB]/15 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${nd.barColor} transition-all duration-300`}
                        style={{ width: `${nd.val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Confirmação Prévia de Custo e Efeito antes da compra */}
          {selectedOption && (
            <div className="p-4 rounded-2xl bg-[#87CEEB]/18 dark:bg-[#3B82B5]/20 border-2 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm space-y-3 animate-slideUpSubtle">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#3B82B5]/20 dark:border-[#87CEEB]/20 pb-2.5">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-[#3B82B5] dark:text-[#87CEEB] font-extrabold block">
                    Revisão de Custo e Efeito Antes da Confirmação
                  </span>
                  <h4 className="font-display text-sm sm:text-base font-extrabold text-[#123B5D] dark:text-white">
                    {selectedOption.title}
                  </h4>
                </div>
                <span className="text-base sm:text-lg font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-300">
                  Custo: {formatCurrencyCents(calculateFinalPrice(selectedOption))}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-white/90 dark:bg-[#081726]/80 p-3 rounded-xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF] block">
                    Impacto Financeiro:
                  </span>
                  {(() => {
                    const finalCost = calculateFinalPrice(selectedOption);
                    const paidCash = Math.min(player.cash, finalCost);
                    const newDebt = Math.max(0, finalCost - paidCash);
                    return (
                      <>
                        <div className="flex justify-between font-mono tabular-nums">
                          <span className="text-[#1F4E75] dark:text-[#D5ECF8]">
                            Saldo Atual → Após:
                          </span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-300">
                            {formatCurrencyCents(player.cash)} →{' '}
                            {formatCurrencyCents(player.cash - paidCash)}
                          </span>
                        </div>
                        {newDebt > 0 && (
                          <div className="flex justify-between font-mono tabular-nums text-rose-700 dark:text-rose-300">
                            <span>Registrado em Dívida Médica:</span>
                            <span className="font-bold">+{formatCurrencyCents(newDebt)}</span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

                <div className="bg-white/90 dark:bg-[#081726]/80 p-3 rounded-xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF] block">
                    Efeito nas Necessidades (Antes → Depois):
                  </span>
                  {Object.entries(selectedOption.effects).map(([key, delta]) => {
                    if (!delta) return null;
                    const k = key as keyof PlayerNeeds;
                    const beforeVal = player.needs?.[k] ?? 0;
                    const afterVal = clampNeed(beforeVal + delta);
                    return (
                      <div key={key} className="flex justify-between font-mono tabular-nums">
                        <span className="text-[#1F4E75] dark:text-[#D5ECF8]">
                          {getNeedLabel(key)}:
                        </span>
                        <span className="font-bold text-[#123B5D] dark:text-[#87CEEB]">
                          {beforeVal} → {afterVal} ({delta > 0 ? `+${delta}` : `${delta}`})
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSelectedOption(null);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#081726]/80 hover:bg-[#F4F9FC] dark:hover:bg-[#1F4E75]/60 text-[#1F4E75] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 text-xs font-bold cursor-pointer transition-colors"
                >
                  Cancelar Seleção
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    const isOwner = checkIsOwner(selectedOption);
                    onConfirmRecovery(selectedOption, isOwner);
                    setSelectedOption(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] text-xs font-extrabold shadow-[0_8px_20px_rgba(59,130,181,0.28)] transition-all cursor-pointer active:scale-[0.99]"
                >
                  <Check className="w-3.5 h-3.5" />
                  Confirmar Contratação ({formatCurrencyCents(calculateFinalPrice(selectedOption))})
                </button>
              </div>
            </div>
          )}

          {/* Recovery Services Options Catalog */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
              <h3 className="text-sm font-extrabold text-[#123B5D] dark:text-white tracking-tight flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" />
                Empresas e Serviços de Recuperação
              </h3>
              <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-[#F4F9FC] dark:bg-[#081726]/80 p-1 rounded-xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setFilterMode('current_district');
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    filterMode === 'current_district'
                      ? 'bg-[#87CEEB] text-[#123B5D] font-extrabold shadow-sm'
                      : 'text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white font-semibold'
                  }`}
                >
                  Distrito Atual ({districtOptions.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setFilterMode('all');
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-[#87CEEB] text-[#123B5D] font-extrabold shadow-sm'
                      : 'text-[#3B82B5] dark:text-[#93C5DF] hover:text-[#123B5D] dark:hover:text-white font-semibold'
                  }`}
                >
                  Todas as 4 Áreas ({RECOVERY_OPTIONS_CATALOG.length})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {displayedOptions.map((opt) => {
                const isOwner = checkIsOwner(opt);
                const finalCost = calculateFinalPrice(opt);
                const canAcquire = canAcquireOption(opt);
                const requiresDebt = opt.districtId === 'saude' && player.cash < finalCost;
                const isSelected = selectedOption?.id === opt.id;
                const company = opt.companyId ? COMPANIES_MAP.get(opt.companyId) : null;

                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      if (canAcquire) {
                        sounds.playClick();
                        setSelectedOption(opt);
                      }
                    }}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#87CEEB]/20 dark:bg-[#3B82B5]/25 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm cursor-pointer'
                        : canAcquire
                        ? 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:bg-[#EAF4FB] dark:hover:bg-[#123B5D]/60 hover:border-[#3B82B5]/35 dark:hover:border-[#87CEEB]/35 cursor-pointer'
                        : 'bg-[#F4F9FC]/60 dark:bg-[#081726]/35 border-[#3B82B5]/10 dark:border-[#87CEEB]/10 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-extrabold text-[#123B5D] dark:text-white">
                          {opt.title}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-white dark:bg-[#0D2338] text-[#3B82B5] dark:text-[#93C5DF] rounded-md border border-[#3B82B5]/20 dark:border-[#87CEEB]/20">
                          {opt.categoryLabel}
                        </span>
                        {isOwner && (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/35 rounded-full">
                            Sua Empresa (-30%)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
                        {opt.description}
                      </p>
                      {company && (
                        <p className="text-[11px] text-[#3B82B5] dark:text-[#87CEEB] font-medium flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Empresa: {company.name} ({company.sector})
                          </span>
                        </p>
                      )}
                      {/* Efeitos preview */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {Object.entries(opt.effects).map(([key, val]) => {
                          if (!val) return null;
                          const isBeneficial =
                            key === 'health' || key === 'happiness' ? val > 0 : val < 0;
                          const label = getNeedLabel(key);
                          return (
                            <span
                              key={key}
                              className={`text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-md border ${
                                isBeneficial
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
                              }`}
                            >
                              {label} {val > 0 ? `+${val}` : `${val}`}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <div className="text-right">
                        <span
                          className={`text-base font-mono tabular-nums font-extrabold ${
                            canAcquire
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#3B82B5]/50 dark:text-[#93C5DF]/40'
                          }`}
                        >
                          {formatCurrencyCents(finalCost)}
                        </span>
                        {isOwner && (
                          <p className="text-[10px] text-[#3B82B5]/70 dark:text-[#93C5DF]/60 line-through font-mono tabular-nums">
                            {formatCurrencyCents(opt.cost)}
                          </p>
                        )}
                        {requiresDebt && (
                          <p className="text-[10px] text-rose-700 dark:text-rose-300 font-mono tabular-nums font-semibold">
                            +{formatCurrencyCents(finalCost - player.cash)} dívida
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!canAcquire}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (canAcquire) {
                            sounds.playClick();
                            setSelectedOption(opt);
                          }
                        }}
                        className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#87CEEB] text-[#123B5D] font-extrabold shadow-sm'
                            : canAcquire
                            ? 'bg-white dark:bg-[#0D2338] hover:bg-[#87CEEB] text-[#123B5D] dark:text-[#D5ECF8] hover:text-[#123B5D] border border-[#3B82B5]/25 dark:border-[#87CEEB]/25'
                            : 'bg-[#F4F9FC] dark:bg-[#081726] text-[#3B82B5]/40 dark:text-[#93C5DF]/35 border border-[#3B82B5]/10 dark:border-[#87CEEB]/10 cursor-not-allowed'
                        }`}
                      >
                        {isSelected ? 'Selecionado' : 'Ver Custo & Efeito'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 bg-[#F4F9FC]/70 dark:bg-[#081726]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#28567B] dark:text-[#A9D1E8] shrink-0">
          <span className="flex items-center gap-2">
            <Cross className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
            <span>
              O atendimento de Saúde e do Hospital Central (#30) nunca é negado por falta de saldo.
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="px-5 py-2.5 font-extrabold text-[#123B5D] bg-[#87CEEB] hover:bg-[#72C3E6] rounded-xl transition-all shadow-[0_6px_18px_rgba(59,130,181,0.24)] cursor-pointer self-end sm:self-auto"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
