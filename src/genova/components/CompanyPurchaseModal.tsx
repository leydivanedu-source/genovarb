import React from 'react';
import { CompanyDefinition, CompanyOwnershipState } from '../types/company';
import { Player } from '../types/game';
import {
  Building2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Wallet,
  ShieldCheck,
  Award,
  Layers,
  Lock,
  Calendar,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';
import {
  evaluateCompanyAcquisitionStatus,
  calculateNetWorth,
} from '../constants/companyRequirements';
import { formatCurrencyCents } from '../utils/currency';

interface CompanyPurchaseModalProps {
  company: CompanyDefinition;
  player: Player;
  onConfirm: (companyId: string) => void;
  onCancel: () => void;
  companyOwnership?: CompanyOwnershipState;
  currentSeason?: number;
  activatedEvents?: string[];
}

export const CompanyPurchaseModal: React.FC<CompanyPurchaseModalProps> = ({
  company,
  player,
  onConfirm,
  onCancel,
  companyOwnership = {},
  currentSeason = 1,
  activatedEvents = [],
}) => {
  const status = evaluateCompanyAcquisitionStatus(
    company,
    player,
    companyOwnership,
    currentSeason,
    activatedEvents
  );

  const netWorth = calculateNetWorth(player, companyOwnership);
  const portfolioValue = netWorth - player.cash;

  const canPurchase =
    status.canAfford && status.meetsRequirements && status.isAvailableSeason && !status.isOwned;

  const tierLabel =
    company.tier === 'premium'
      ? 'Empresa Premium'
      : company.tier === 'intermediate'
      ? 'Empresa Intermediária'
      : 'Empresa Econômica';

  const tierBadgeColor =
    company.tier === 'premium'
      ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
      : company.tier === 'intermediate'
      ? 'bg-[#87CEEB]/20 text-[#123B5D] dark:text-[#87CEEB] border-[#3B82B5]/30 dark:border-[#87CEEB]/35'
      : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';

  const [isClosing, setIsClosing] = React.useState(false);

  const handleConfirm = () => {
    if (!canPurchase || isClosing) return;
    setIsClosing(true);
    sounds.playClick();
    setTimeout(() => {
      onConfirm(company.id);
    }, 160);
  };

  const handleCancel = () => {
    if (isClosing) return;
    setIsClosing(true);
    sounds.playClick();
    setTimeout(() => {
      onCancel();
    }, 160);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none ${
        isClosing ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-purchase-title"
    >
      <div
        className={`relative w-full max-w-lg rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] p-5 sm:p-6 text-[#123B5D] dark:text-white flex flex-col gap-3.5 max-h-[92vh] overflow-y-auto ${
          isClosing ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 pb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 shrink-0">
              <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] uppercase tracking-wider text-[#3B82B5] dark:text-[#87CEEB] font-bold block">
                Oportunidade de Mercado
              </span>
              <h2
                id="company-purchase-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white leading-tight"
              >
                Aquisição de Empresa
              </h2>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              className="px-2.5 py-1 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 bg-[#F4F9FC] dark:bg-[#081726]/80 text-[#123B5D] dark:text-white"
              style={{
                borderColor: `${player.color.hex}65`,
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: player.color.hex }}
              />
              {player.name}
            </span>
            <span className="text-[11px] font-medium text-[#3B82B5] dark:text-[#93C5DF] flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Temporada {currentSeason}
            </span>
          </div>
        </div>

        {/* Informações da Empresa */}
        <div className="p-3.5 bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#123B5D] dark:text-white">
                {company.name}
              </h3>
              <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] mt-0.5">
                Categoria:{' '}
                <span className="font-semibold text-[#123B5D] dark:text-[#87CEEB]">
                  {company.categoryLabel}
                </span>{' '}
                · Tipo:{' '}
                <span className="font-semibold text-[#123B5D] dark:text-white">
                  {company.businessType}
                </span>{' '}
                · Distrito:{' '}
                <span className="font-semibold text-[#123B5D] dark:text-white capitalize">
                  {company.districtId}
                </span>
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${tierBadgeColor}`}
            >
              {tierLabel}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-[#1F4E75] dark:text-[#D5ECF8] pt-2 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
            <span className="font-medium">Preço Oficial de Aquisição:</span>
            <span className="font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-300 text-sm">
              {formatCurrencyCents(company.basePrice)}
            </span>
          </div>
        </div>

        {/* Quadro Financeiro do Jogador */}
        <div className="p-3.5 bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl space-y-2 text-xs">
          <div className="flex items-center justify-between text-[#1F4E75] dark:text-[#D5ECF8]">
            <span className="flex items-center gap-1.5 font-medium">
              <Wallet className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB]" />
              Saldo em Caixa:
            </span>
            <span className="font-mono tabular-nums font-extrabold text-[#123B5D] dark:text-white text-sm">
              {formatCurrencyCents(player.cash)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[#1F4E75] dark:text-[#D5ECF8]">
            <span className="flex items-center gap-1.5 font-medium">
              <Layers className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB]" />
              Portfólio de Empresas (Base):
            </span>
            <span className="font-mono tabular-nums font-bold text-[#123B5D] dark:text-[#D5ECF8]">
              {formatCurrencyCents(portfolioValue)}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
            <span className="font-bold flex items-center gap-1.5 text-[#123B5D] dark:text-white">
              <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Patrimônio Líquido Oficial:
            </span>
            <span className="font-mono tabular-nums font-extrabold text-amber-700 dark:text-amber-300 text-sm">
              {formatCurrencyCents(netWorth)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[#3B82B5] dark:text-[#93C5DF] pt-0.5 text-[11px]">
            <span>Voltas Completas no Circuito:</span>
            <span className="font-mono tabular-nums font-bold text-[#123B5D] dark:text-white">
              {player.lapsCompleted} volta(s)
            </span>
          </div>
        </div>

        {/* Requisitos de Aquisição */}
        <div className="p-3.5 bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 rounded-2xl space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#123B5D] dark:text-white border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 pb-2">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" />
              Requisitos de Aquisição
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${
                status.meetsRequirements
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                  : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35'
              }`}
            >
              {status.meetsRequirements ? 'Cumpridos' : 'Pendentes'}
            </span>
          </div>

          {status.evaluations.length === 0 ? (
            <div className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 py-0.5 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Sem requisitos adicionais. Aquisição livre mediante saldo suficiente em caixa.</span>
            </div>
          ) : (
            <div className="space-y-1.5">
              {status.evaluations.map((evalItem, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                    evalItem.fulfilled
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {evalItem.fulfilled ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold">{evalItem.description}</div>
                      <div className="text-[11px] opacity-80 font-mono tabular-nums">
                        Atual: {evalItem.currentValueText}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0 ${
                      evalItem.fulfilled
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {evalItem.fulfilled ? 'OK' : 'Falta'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alerta de Disponibilidade Sazonal se bloqueada */}
        {!status.isAvailableSeason && (
          <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-500/35 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-amber-800 dark:text-amber-300 font-bold">
                Janela de Mercado Fechada
              </strong>
              Esta empresa pertence a um lote sazonal não disponível na Temporada {currentSeason}.
            </div>
          </div>
        )}

        {/* Aviso de Saldo Insuficiente se aplicável */}
        {!status.canAfford && (
          <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/35 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-rose-800 dark:text-rose-300 font-bold">
                Saldo Insuficiente
              </strong>
              Você possui {formatCurrencyCents(player.cash)}, mas são necessários{' '}
              {formatCurrencyCents(company.basePrice)} em caixa (faltam{' '}
              {formatCurrencyCents(company.basePrice - player.cash)}).
            </div>
          </div>
        )}

        {/* Motivos de Bloqueio Consolidados se houver */}
        {!canPurchase && status.blockingReasons.length > 0 && (
          <div className="p-3 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 text-xs text-[#1F4E75] dark:text-[#D5ECF8] space-y-1">
            <div className="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Impedimentos para a compra:
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-[#28567B] dark:text-[#A9D1E8]">
              {status.blockingReasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Botões de Ação */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
          <button
            type="button"
            onClick={handleCancel}
            className="flex-1 py-2.5 px-4 rounded-xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 bg-[#F4F9FC] hover:bg-[#EAF4FB] dark:bg-[#081726]/80 dark:hover:bg-[#1F4E75]/60 text-[#1F4E75] dark:text-[#D5ECF8] font-bold text-xs sm:text-sm transition-colors cursor-pointer text-center"
          >
            Não Comprar (Recusar)
          </button>

          <button
            type="button"
            disabled={!canPurchase}
            onClick={handleConfirm}
            className={`flex-1 py-2.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 ${
              canPurchase
                ? 'bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] shadow-[0_8px_22px_rgba(59,130,181,0.28)] cursor-pointer active:scale-[0.99]'
                : 'bg-[#F4F9FC] dark:bg-[#081726]/50 text-[#3B82B5]/45 dark:text-[#93C5DF]/35 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 cursor-not-allowed'
            }`}
          >
            {canPurchase ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Confirmar Compra ({formatCurrencyCents(company.basePrice)})
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                Aquisição Bloqueada
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
