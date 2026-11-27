// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { useState, useMemo } from 'react';
import { Player } from '../types/game';
import { CompanyDefinition, CompanyOwnershipState, PendingCompanyResaleOffer } from '../types/company';
import { CompaniesOperationalStateMap } from '../types/economy';
import { COMPANIES_CATALOG } from '../constants/companies';
import { getBrokerageForTile, calculateMarketBuybackPrice } from '../constants/brokerages';
import { calculateStockValueAtCostCents } from '../constants/companyEconomy';
import { UNAPPROVED_EMPTY_ECONOMY_PARAMS } from '../constants/economyPlaceholders';
import { formatCurrencyCents, unitsToCents } from '../utils/currency';
import {
  Building2,
  TrendingDown,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  X,
  Coins,
  ShieldCheck,
  UserCheck,
  Clock,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface BrokerageModalProps {
  isOpen: boolean;
  onClose: () => void;
  activePlayer: Player;
  players: Player[];
  companyOwnership: CompanyOwnershipState;
  companyOperations?: CompaniesOperationalStateMap;
  brokerageTileId: string;
  onSellToPlayer: (
    companyId: string,
    buyerPlayerId: number,
    askingPrice: number
  ) => Promise<{ success: boolean; error?: string }>;
  onSellToMarket: (companyId: string) => Promise<{ success: boolean; error?: string }>;
  pendingOffers?: PendingCompanyResaleOffer[];
  onCreatePendingOffer?: (
    companyId: string,
    buyerPlayerId: number | null,
    askingPrice: number
  ) => { success: boolean; error?: string };
  onCancelPendingOffer?: (companyId: string) => void;
}

type TradeMode = 'market' | 'p2p';

export const BrokerageModal: React.FC<BrokerageModalProps> = ({
  isOpen,
  onClose,
  activePlayer,
  players,
  companyOwnership,
  companyOperations = {},
  brokerageTileId,
  onSellToPlayer,
  onSellToMarket,
  pendingOffers = [],
  onCancelPendingOffer,
}) => {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [tradeMode, setTradeMode] = useState<TradeMode>('market');
  const [selectedBuyerId, setSelectedBuyerId] = useState<number | null>(null);
  const [customPriceCents, setCustomPriceCents] = useState<number>(15000);
  const [customPriceInput, setCustomPriceInput] = useState<string>('150.00');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const formatCentsForInput = (cents: number): string => (cents / 100).toFixed(2);

  const setPriceFromCents = (cents: number) => {
    const safeCents = Math.max(100, Math.round(cents));
    setCustomPriceCents(safeCents);
    setCustomPriceInput(formatCentsForInput(safeCents));
  };

  const handlePriceInputChange = (rawValue: string) => {
    setCustomPriceInput(rawValue);
    const normalized = rawValue.trim().replace(',', '.');
    if (!normalized) {
      setCustomPriceCents(0);
      return;
    }
    const parsed = Number(normalized);
    if (Number.isFinite(parsed) && parsed > 0) {
      try {
        setCustomPriceCents(unitsToCents(parsed));
      } catch {
        setCustomPriceCents(0);
      }
    } else {
      setCustomPriceCents(0);
    }
  };

  const brokerageInfo = useMemo(
    () => getBrokerageForTile(brokerageTileId),
    [brokerageTileId]
  );

  // Empresas que pertencem exclusivamente ao jogador ativo
  const ownedCompanies = useMemo(() => {
    return COMPANIES_CATALOG.filter((comp) => companyOwnership[comp.id] === activePlayer.id);
  }, [companyOwnership, activePlayer.id]);

  const selectedCompany = useMemo(() => {
    return COMPANIES_CATALOG.find((c) => c.id === selectedCompanyId) || null;
  }, [selectedCompanyId]);

  // Outros jogadores elegíveis como compradores
  const otherPlayers = useMemo(() => {
    return players.filter((p) => p.id !== activePlayer.id);
  }, [players, activePlayer.id]);

  // Seleciona o primeiro comprador válido por padrão se nenhum estiver selecionado
  React.useEffect(() => {
    if (otherPlayers.length > 0 && selectedBuyerId === null) {
      setSelectedBuyerId(otherPlayers[0].id);
    }
  }, [otherPlayers, selectedBuyerId]);

  // Ao selecionar empresa, inicializa o preço com o preço base da empresa em centavos
  const handleSelectCompany = (comp: CompanyDefinition) => {
    sounds.playClick();
    setSelectedCompanyId(comp.id);
    setPriceFromCents(comp.basePrice);
    setStatusMessage(null);
  };

  const selectedBuyer = useMemo(() => {
    return players.find((p) => p.id === selectedBuyerId) || null;
  }, [players, selectedBuyerId]);

  // Preço de recompra pelo Banco (-20% fixo sobre preço-base + galpão + estoque ao custo) + liquidação 1:1 do caixa empresarial
  const getCompanyBuybackSummary = (comp: CompanyDefinition) => {
    const op = companyOperations[comp.id];
    const warehouseInvestedCents = op?.warehouseInvestedCents ?? 0;
    const products = UNAPPROVED_EMPTY_ECONOMY_PARAMS.productsByCompanyId[comp.id] || [];
    const stockAtCostCents = op ? calculateStockValueAtCostCents(op, products) : 0;
    const depreciableBaseCents = comp.basePrice + warehouseInvestedCents + stockAtCostCents;
    const depreciatedAssetsCents = calculateMarketBuybackPrice(
      comp,
      warehouseInvestedCents,
      stockAtCostCents
    );
    const companyCashCents = op?.companyCashCents ?? 0;
    const totalPayoutCents = depreciatedAssetsCents + companyCashCents;
    return {
      depreciableBaseCents,
      discountCents: depreciableBaseCents - depreciatedAssetsCents,
      depreciatedAssetsCents,
      companyCashCents,
      totalPayoutCents,
    };
  };

  const selectedBuybackSummary = useMemo(() => {
    if (!selectedCompany) {
      return {
        depreciableBaseCents: 0,
        discountCents: 0,
        depreciatedAssetsCents: 0,
        companyCashCents: 0,
        totalPayoutCents: 0,
      };
    }
    return getCompanyBuybackSummary(selectedCompany);
  }, [selectedCompany, companyOperations]);

  const buybackPrice = selectedBuybackSummary.totalPayoutCents;

  // Verificação de saldo do comprador para venda P2P
  const buyerHasSufficientCash = useMemo(() => {
    if (!selectedBuyer) return false;
    return selectedBuyer.cash >= customPriceCents && customPriceCents > 0;
  }, [selectedBuyer, customPriceCents]);

  // Oferta pendente existente para a empresa selecionada
  const existingPendingOffer = useMemo(() => {
    if (!selectedCompanyId) return null;
    return pendingOffers.find((o) => o.companyId === selectedCompanyId) || null;
  }, [pendingOffers, selectedCompanyId]);

  // Handler de confirmação de venda ao mercado
  const handleConfirmMarketBuyback = async () => {
    if (!selectedCompany || isSubmitting) return;
    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await onSellToMarket(selectedCompany.id);
      if (res.success) {
        setStatusMessage({
          type: 'success',
          text: `Sucesso! ${selectedCompany.name} foi recomprada pelo mercado corporativo por ${formatCurrencyCents(buybackPrice)}.`,
        });
        setSelectedCompanyId(null);
      } else {
        setStatusMessage({
          type: 'error',
          text: res.error || 'Erro ao processar recompra pelo mercado.',
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Falha de comunicação na transação de mercado.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handler de confirmação de venda direta P2P para outro jogador
  const handleConfirmP2PSale = async () => {
    if (!selectedCompany || !selectedBuyer || isSubmitting) return;
    if (customPriceCents <= 0 || !Number.isInteger(customPriceCents)) {
      setStatusMessage({
        type: 'error',
        text: 'Informe um preço válido maior que §0,00.',
      });
      return;
    }
    if (!buyerHasSufficientCash) {
      setStatusMessage({
        type: 'error',
        text: `O comprador ${selectedBuyer.name} possui apenas ${formatCurrencyCents(selectedBuyer.cash)} e não pode pagar ${formatCurrencyCents(customPriceCents)}.`,
      });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await onSellToPlayer(selectedCompany.id, selectedBuyer.id, customPriceCents);
      if (res.success) {
        setStatusMessage({
          type: 'success',
          text: `Transação concluída! ${selectedCompany.name} foi transferida para ${selectedBuyer.name} por ${formatCurrencyCents(customPriceCents)}.`,
        });
        setSelectedCompanyId(null);
      } else {
        setStatusMessage({
          type: 'error',
          text: res.error || 'Erro ao transferir empresa para o jogador.',
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Falha de comunicação na transação entre jogadores.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const [isClosing, setIsClosing] = useState<boolean>(false);

  React.useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
    }
  }, [isOpen]);

  const handleRequestClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    sounds.playClick();
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 160);
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none ${
        isClosing ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="brokerage-modal-title"
    >
      <div
        className={`relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] overflow-hidden text-[#123B5D] dark:text-white ${
          isClosing ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        {/* Cabeçalho da Corretora */}
        <div className="relative px-5 sm:px-6 py-4 sm:py-5 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md bg-[#F4F9FC] dark:bg-[#081726] text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/20 dark:border-[#87CEEB]/25">
                  CASA #{brokerageTileId}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3B82B5] dark:text-[#87CEEB]">
                  Mesa de Negociação
                </span>
              </div>
              <h2
                id="brokerage-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white tracking-tight truncate mt-0.5"
              >
                {brokerageInfo?.name || `Corretora de Valores #${brokerageTileId}`}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[10px] text-[#3B82B5] dark:text-[#93C5DF] uppercase font-bold tracking-wider">
                Jogador Ativo
              </span>
              <div className="flex items-center gap-1.5 font-bold text-sm text-[#123B5D] dark:text-white">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: activePlayer.color.hex }}
                />
                <span>{activePlayer.name}</span>
                <span className="text-[#3B82B5]/50">·</span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyCents(activePlayer.cash)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRequestClose}
              className="p-2 rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#1F4E75]/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82B5] dark:focus-visible:ring-[#87CEEB]"
              title="Fechar / Continuar Turno"
              aria-label="Fechar corretora"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra de Status Rápido */}
        <div className="bg-[#F4F9FC] dark:bg-[#081726]/70 px-5 sm:px-6 py-2.5 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs text-[#28567B] dark:text-[#A9D1E8] shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="font-medium">
              Liquidação Imediata: Recompra com <strong className="text-[#123B5D] dark:text-white">deságio fixo de 20%</strong> ou{' '}
              <strong className="text-[#123B5D] dark:text-white">negociação livre P2P</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-[#3B82B5] dark:text-[#93C5DF] shrink-0">
            <Coins className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>
              Portfólio: <strong className="text-[#123B5D] dark:text-white">{ownedCompanies.length}</strong>{' '}
              {ownedCompanies.length === 1 ? 'empresa' : 'empresas'}
            </span>
          </div>
        </div>

        {/* Mensagens de Feedback / Alerta */}
        {statusMessage && (
          <div
            className={`px-5 sm:px-6 py-2.5 text-xs flex items-center gap-2 border-b animate-slideUpSubtle shrink-0 font-medium ${
              statusMessage.type === 'success'
                ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border-emerald-500/30'
                : 'bg-rose-500/12 text-rose-800 dark:text-rose-200 border-rose-500/30'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Corpo com Scroll Suave */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Se o jogador não possuir empresas */}
          {ownedCompanies.length === 0 ? (
            <div className="py-6 sm:py-8 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#87CEEB]/20 dark:bg-[#87CEEB]/15 border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 flex items-center justify-center text-[#123B5D] dark:text-[#87CEEB]">
                <Building2 className="w-8 h-8" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#123B5D] dark:text-white">
                  Nenhuma Empresa no Portfólio
                </h3>
                <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
                  Você não possui empresas de sua propriedade para negociar nesta Corretora no momento. Adquira empresas ao aterrissar em suas respectivas casas durante o circuito corporativo!
                </p>
              </div>

              {/* Quadro Informativo de Regras da Corretora */}
              <div className="max-w-md mx-auto p-4 bg-[#F4F9FC] dark:bg-[#081726]/70 rounded-2xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 text-left space-y-2 text-xs">
                <div className="font-extrabold text-[#123B5D] dark:text-[#87CEEB] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" />
                  Operações da Mesa de Corretagem:
                </div>
                <ul className="space-y-1.5 text-[#1F4E75] dark:text-[#D5ECF8] list-disc list-inside leading-relaxed">
                  <li>
                    <strong>Recompra pelo Mercado:</strong> Liquidez imediata com 20% de deságio fixo (ex: §150,00 retorna §120,00) + liquidação 1:1 do caixa empresarial.
                  </li>
                  <li>
                    <strong>Revenda entre Jogadores:</strong> Negociação direta sem taxas ao preço acordado livremente (caixa, estoque e galpão acompanham a empresa).
                  </li>
                </ul>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleRequestClose}
                  className="px-6 py-2.5 bg-[#87CEEB] hover:bg-[#72C3E6] text-[#123B5D] font-extrabold rounded-xl text-sm transition-all shadow-[0_8px_22px_rgba(59,130,181,0.28)] cursor-pointer active:scale-[0.99]"
                >
                  Concluir Visita / Continuar Turno
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* ETAPA 1: Selecionar Empresa para Negociação */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF] mb-2.5">
                  1. Selecione a empresa a ser negociada ({ownedCompanies.length} no portfólio):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ownedCompanies.map((comp) => {
                    const isSelected = comp.id === selectedCompanyId;
                    const tierColor =
                      comp.tier === 'premium'
                        ? 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                        : comp.tier === 'intermediate'
                        ? 'border-[#3B82B5]/30 dark:border-[#87CEEB]/35 bg-[#87CEEB]/20 text-[#123B5D] dark:text-[#87CEEB]'
                        : 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';

                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => handleSelectCompany(comp)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/28 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm'
                            : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:bg-[#EAF4FB] dark:hover:bg-[#123B5D]/60 hover:border-[#3B82B5]/35 dark:hover:border-[#87CEEB]/35'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <span className={`text-[10px] font-bold font-mono tabular-nums px-2 py-0.5 rounded-full border ${tierColor}`}>
                            {comp.tier.toUpperCase()} · {formatCurrencyCents(comp.basePrice)}
                          </span>
                          <span className="text-[10px] font-semibold text-[#3B82B5] dark:text-[#93C5DF] uppercase">
                            {comp.sector}
                          </span>
                        </div>
                        <div className="font-extrabold text-sm text-[#123B5D] dark:text-white">
                          {comp.name}
                        </div>
                        <div className="mt-2 pt-2 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-center justify-between text-[11px] text-[#28567B] dark:text-[#A9D1E8]">
                          <span>
                            Recompra Banco:{' '}
                            <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                              {formatCurrencyCents(getCompanyBuybackSummary(comp).totalPayoutCents)}
                            </strong>
                          </span>
                          {isSelected && (
                            <span className="text-[#123B5D] dark:text-[#87CEEB] font-extrabold">
                              Selecionada ✓
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ETAPA 2: Painel de Negociação com a Empresa Selecionada */}
              {selectedCompany && (
                <div className="p-4 bg-[#F4F9FC] dark:bg-[#081726]/70 rounded-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 pb-3">
                    <div>
                      <span className="text-[10px] font-bold text-[#3B82B5] dark:text-[#93C5DF] uppercase tracking-wider">
                        Empresa Selecionada
                      </span>
                      <h3 className="font-display text-base font-extrabold text-[#123B5D] dark:text-white">
                        {selectedCompany.name}
                      </h3>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[#3B82B5] dark:text-[#93C5DF] uppercase font-bold">
                        Preço Base Original
                      </span>
                      <div className="text-sm font-mono tabular-nums font-extrabold text-[#123B5D] dark:text-white">
                        {formatCurrencyCents(selectedCompany.basePrice)}
                      </div>
                    </div>
                  </div>

                  {/* Alerta de Oferta Pendente se houver */}
                  {existingPendingOffer && (
                    <div className="p-3 bg-amber-500/12 border border-amber-500/35 rounded-xl text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>
                          Esta empresa já possui uma oferta aberta de{' '}
                          <strong className="font-mono tabular-nums">
                            {formatCurrencyCents(existingPendingOffer.askingPrice)}
                          </strong>
                          .
                        </span>
                      </div>
                      {onCancelPendingOffer && (
                        <button
                          type="button"
                          onClick={() => onCancelPendingOffer(selectedCompany.id)}
                          className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-900 dark:text-amber-200 rounded-lg font-bold text-[11px] cursor-pointer transition-colors"
                        >
                          Cancelar Oferta
                        </button>
                      )}
                    </div>
                  )}

                  {/* Seleção da Modalidade: Mercado vs P2P */}
                  <div>
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF] mb-2">
                      2. Escolha o canal de liquidação:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setTradeMode('market');
                        }}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          tradeMode === 'market'
                            ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/28 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm'
                            : 'bg-white dark:bg-[#0D2338]/90 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:border-[#3B82B5]/35 dark:hover:border-[#87CEEB]/35'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-extrabold text-xs mb-1">
                          <TrendingDown className="w-4 h-4" />
                          <span>Recompra pelo Mercado</span>
                        </div>
                        <p className="text-[11px] text-[#28567B] dark:text-[#A9D1E8] leading-snug">
                          Liquidação garantida com <strong>deságio fixo de 20%</strong>. A empresa retorna ao catálogo.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setTradeMode('p2p');
                        }}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          tradeMode === 'p2p'
                            ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/28 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm'
                            : 'bg-white dark:bg-[#0D2338]/90 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:border-[#3B82B5]/35 dark:hover:border-[#87CEEB]/35'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[#123B5D] dark:text-[#87CEEB] font-extrabold text-xs mb-1">
                          <ArrowRightLeft className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" />
                          <span>Venda Direta a Jogador (P2P)</span>
                        </div>
                        <p className="text-[11px] text-[#28567B] dark:text-[#A9D1E8] leading-snug">
                          Transfira para outro participante pelo preço que você definir livremente.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Painel Específico: Recompra pelo Mercado */}
                  {tradeMode === 'market' && (
                    <div className="p-4 bg-white dark:bg-[#0D2338]/90 rounded-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 space-y-3.5">
                      <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-extrabold text-xs">
                        <TrendingDown className="w-4 h-4" />
                        <span>Fórmula Econômica Obrigatória (Desvalorização de 20%)</span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                        <div className="p-2.5 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
                          <span className="text-[10px] font-sans text-[#3B82B5] dark:text-[#93C5DF] block">
                            Base de Ativos
                          </span>
                          <span className="font-bold text-[#123B5D] dark:text-white">
                            {formatCurrencyCents(selectedBuybackSummary.depreciableBaseCents)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
                          <span className="text-[10px] font-sans text-[#3B82B5] dark:text-[#93C5DF] block">
                            Deságio (20%)
                          </span>
                          <span className="font-bold text-rose-700 dark:text-rose-400">
                            -{formatCurrencyCents(selectedBuybackSummary.discountCents)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/35">
                          <span className="text-[10px] font-sans text-emerald-700 dark:text-emerald-300 block font-bold">
                            Total a Receber
                          </span>
                          <span className="font-extrabold text-emerald-700 dark:text-emerald-300 text-sm">
                            {formatCurrencyCents(buybackPrice)}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#F4F9FC] dark:bg-[#081726]/80 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
                          <span className="text-[10px] font-sans text-[#3B82B5] dark:text-[#93C5DF] block">
                            Novo Saldo em Caixa
                          </span>
                          <span className="font-bold text-[#123B5D] dark:text-white">
                            {formatCurrencyCents(activePlayer.cash + buybackPrice)}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
                        Ao confirmar, o valor de <strong>{formatCurrencyCents(buybackPrice)}</strong> (
                        {formatCurrencyCents(selectedBuybackSummary.depreciatedAssetsCents)} dos ativos com deságio de 20%
                        {selectedBuybackSummary.companyCashCents > 0
                          ? ` + ${formatCurrencyCents(selectedBuybackSummary.companyCashCents)} de liquidação 1:1 do caixa empresarial`
                          : ''}
                        ) será processado e a empresa <strong>{selectedCompany.name}</strong> voltará a ficar disponível para compra.
                      </p>

                      <div className="pt-1 flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={handleConfirmMarketBuyback}
                          className="flex-1 py-3 px-4 bg-[#87CEEB] hover:bg-[#72C3E6] disabled:opacity-50 text-[#123B5D] font-extrabold rounded-xl text-sm transition-all shadow-[0_8px_22px_rgba(59,130,181,0.28)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                        >
                          <Coins className="w-4 h-4" />
                          <span>Confirmar Venda ao Mercado por {formatCurrencyCents(buybackPrice)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedCompanyId(null)}
                          className="py-3 px-4 bg-[#F4F9FC] hover:bg-[#EAF4FB] dark:bg-[#081726]/80 dark:hover:bg-[#1F4E75]/60 text-[#1F4E75] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 font-bold rounded-xl text-xs cursor-pointer transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Painel Específico: Venda P2P */}
                  {tradeMode === 'p2p' && (
                    <div className="p-4 bg-white dark:bg-[#0D2338]/90 rounded-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 space-y-4">
                      {otherPlayers.length === 0 ? (
                        <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                          Não há outros jogadores nesta partida para negociação P2P.
                        </p>
                      ) : (
                        <>
                          {/* Selecionar Comprador */}
                          <div>
                            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF] mb-2">
                              Selecione o jogador comprador:
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {otherPlayers.map((player) => {
                                const isBuyerSelected = player.id === selectedBuyerId;
                                return (
                                  <button
                                    key={player.id}
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      setSelectedBuyerId(player.id);
                                    }}
                                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                      isBuyerSelected
                                        ? 'bg-[#87CEEB]/22 dark:bg-[#3B82B5]/28 border-[#3B82B5] dark:border-[#87CEEB] shadow-sm'
                                        : 'bg-[#F4F9FC] dark:bg-[#081726]/70 border-[#3B82B5]/15 dark:border-[#87CEEB]/15 hover:border-[#3B82B5]/35 dark:hover:border-[#87CEEB]/35'
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5 font-extrabold text-xs text-[#123B5D] dark:text-white">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: player.color.hex }}
                                      />
                                      <span className="truncate">{player.name}</span>
                                    </div>
                                    <div className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1 font-bold">
                                      Caixa: {formatCurrencyCents(player.cash)}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Definir Preço de Venda */}
                          <div>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                              <label className="text-xs font-extrabold uppercase tracking-wider text-[#3B82B5] dark:text-[#93C5DF]">
                                Preço acordado de negociação (§):
                              </label>
                              <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono tabular-nums">
                                Preço base original: {formatCurrencyCents(selectedCompany.basePrice)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="number"
                                min="1"
                                step="10"
                                value={customPriceInput}
                                onChange={(e) => handlePriceInputChange(e.target.value)}
                                className="w-36 py-2 px-3 bg-[#F4F9FC] dark:bg-[#081726] border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 rounded-xl text-[#123B5D] dark:text-white font-mono tabular-nums font-bold text-base focus:border-[#3B82B5] dark:focus:border-[#87CEEB] focus:outline-none"
                              />
                              <div className="flex flex-wrap gap-1.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setPriceFromCents(selectedCompany.basePrice)}
                                  className="px-2.5 py-2 bg-[#F4F9FC] hover:bg-[#EAF4FB] dark:bg-[#081726] dark:hover:bg-[#1F4E75]/60 text-[#123B5D] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 rounded-xl text-xs font-mono tabular-nums font-bold cursor-pointer transition-colors"
                                >
                                  Custo ({formatCurrencyCents(selectedCompany.basePrice)})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPriceFromCents(customPriceCents + 2000)}
                                  className="px-2.5 py-2 bg-[#F4F9FC] hover:bg-[#EAF4FB] dark:bg-[#081726] dark:hover:bg-[#1F4E75]/60 text-[#123B5D] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 rounded-xl text-xs font-mono tabular-nums font-bold cursor-pointer transition-colors"
                                >
                                  +§20,00
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPriceFromCents(customPriceCents + 5000)}
                                  className="px-2.5 py-2 bg-[#F4F9FC] hover:bg-[#EAF4FB] dark:bg-[#081726] dark:hover:bg-[#1F4E75]/60 text-[#123B5D] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 rounded-xl text-xs font-mono tabular-nums font-bold cursor-pointer transition-colors"
                                >
                                  +§50,00
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Simulação Financeira da Transação P2P */}
                          {selectedBuyer && (
                            <div className="p-3 bg-[#F4F9FC] dark:bg-[#081726]/80 rounded-xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-2 text-xs">
                              <span className="text-[10px] font-bold text-[#3B82B5] dark:text-[#93C5DF] uppercase tracking-wider block">
                                Simulação Financeira da Transferência
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                                <div className="p-2.5 bg-white dark:bg-[#0D2338] rounded-xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
                                  <span className="text-[10px] font-sans text-[#3B82B5] dark:text-[#93C5DF] block">
                                    Vendedor ({activePlayer.name})
                                  </span>
                                  <div className="text-[#1F4E75] dark:text-[#D5ECF8]">
                                    {formatCurrencyCents(activePlayer.cash)} →{' '}
                                    <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                                      {formatCurrencyCents(activePlayer.cash + customPriceCents)}
                                    </strong>
                                  </div>
                                </div>
                                <div className="p-2.5 bg-white dark:bg-[#0D2338] rounded-xl border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
                                  <span className="text-[10px] font-sans text-[#3B82B5] dark:text-[#93C5DF] block">
                                    Comprador ({selectedBuyer.name})
                                  </span>
                                  <div className="text-[#1F4E75] dark:text-[#D5ECF8]">
                                    {formatCurrencyCents(selectedBuyer.cash)} →{' '}
                                    <strong
                                      className={`font-bold ${
                                        selectedBuyer.cash >= customPriceCents
                                          ? 'text-[#123B5D] dark:text-[#87CEEB]'
                                          : 'text-rose-700 dark:text-rose-400'
                                      }`}
                                    >
                                      {formatCurrencyCents(selectedBuyer.cash - customPriceCents)}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              {!buyerHasSufficientCash && (
                                <div className="p-2.5 bg-rose-500/12 border border-rose-500/35 rounded-xl text-[11px] text-rose-800 dark:text-rose-200 flex items-center gap-2 font-medium">
                                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                                  <span>
                                    {selectedBuyer.name} possui apenas{' '}
                                    {formatCurrencyCents(selectedBuyer.cash)} em caixa. Reduza o preço para prosseguir.
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="pt-1 flex flex-col sm:flex-row gap-2">
                            <button
                              type="button"
                              disabled={isSubmitting || !buyerHasSufficientCash}
                              onClick={handleConfirmP2PSale}
                              className="flex-1 py-3 px-4 bg-[#87CEEB] hover:bg-[#72C3E6] disabled:opacity-45 disabled:cursor-not-allowed text-[#123B5D] font-extrabold rounded-xl text-sm transition-all shadow-[0_8px_22px_rgba(59,130,181,0.28)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                            >
                              <UserCheck className="w-4 h-4" />
                              <span>
                                Confirmar Transferência para {selectedBuyer?.name} (
                                {formatCurrencyCents(customPriceCents)})
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedCompanyId(null)}
                              className="py-3 px-4 bg-[#F4F9FC] hover:bg-[#EAF4FB] dark:bg-[#081726]/80 dark:hover:bg-[#1F4E75]/60 text-[#1F4E75] dark:text-[#D5ECF8] border border-[#3B82B5]/20 dark:border-[#87CEEB]/20 font-bold rounded-xl text-xs cursor-pointer transition-colors"
                            >
                              Cancelar
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Rodapé Fixo */}
        <div className="px-5 sm:px-6 py-4 bg-[#F4F9FC]/70 dark:bg-[#081726]/60 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shrink-0">
          <div className="text-[#3B82B5] dark:text-[#93C5DF] text-[11px] font-medium">
            Corretora #{brokerageTileId} ({brokerageInfo?.districtName})
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            className="py-2.5 px-5 bg-white hover:bg-[#EAF4FB] dark:bg-[#0D2338] dark:hover:bg-[#1F4E75]/60 text-[#123B5D] dark:text-white border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 font-bold rounded-xl text-xs transition-colors cursor-pointer self-end sm:self-auto"
          >
            Concluir Negociações / Continuar Turno
          </button>
        </div>
      </div>
    </div>
  );
};
