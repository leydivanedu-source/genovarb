import React from 'react';
import { X, GitCommit, Tag } from 'lucide-react';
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

        {/* Scrollable Versions */}
        <div className="p-5 sm:p-6 space-y-3.5 overflow-y-auto custom-scrollbar">
          {/* Version 1.1.4.3 */}
          <div className="p-4 rounded-2xl bg-[#87CEEB]/15 dark:bg-[#123B5D]/65 border border-[#3B82B5]/35 dark:border-[#87CEEB]/35">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-[#87CEEB] text-sm">
                <GitCommit className="w-4 h-4 shrink-0" /> Versão 1.1.4.3
              </span>
              <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono font-semibold">
                Tela de Resultado & Placar ao Vivo
              </span>
            </div>
            <p className="text-xs text-[#1F4E75] dark:text-[#D5ECF8] mb-2">
              Transformação da resolução das cartas em etapa formativa própria com placar dinâmico:
            </p>
            <ul className="text-xs text-[#28567B] dark:text-[#A9D1E8] space-y-1.5 list-disc list-inside leading-relaxed">
              <li><strong className="text-[#123B5D] dark:text-white">Tela de Resultado Pós-Resposta:</strong> Exibição de três classificações oficiais baseadas nos dados da carta — <em>Parabéns!</em> (decisão recomendada/excelente), <em>Resposta razoável</em> (aceitável com pontos de melhoria) e <em>Resposta incorreta ou prejudicial</em> (risco/penalidade) — com feedback formativo detalhado e aprendizado executivo GENOVA.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Placar ao Vivo:</strong> Exibe em tempo real o nome, cor, pontuação e casa de cada jogador, destacando o jogador da vez e atualizando antes da transição de turno.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Continuação Controlada:</strong> O jogador decide quando fechar a tela de resultado através do botão <em>Continuar (Próximo Jogador)</em>, prevenindo resoluções repetidas.</li>
            </ul>
          </div>

          {/* Version 1.1.4.2 */}
          <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/18 dark:border-[#87CEEB]/18">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-white text-sm">
                <GitCommit className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" /> Versão 1.1.4.2
              </span>
              <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono">
                Consequências Secretas & Pontuação
              </span>
            </div>
            <p className="text-xs text-[#1F4E75] dark:text-[#D5ECF8] mb-2">
              Implementação de consequências secretas nas cartas e separação conceitual entre modos:
            </p>
            <ul className="text-xs text-[#28567B] dark:text-[#A9D1E8] space-y-1.5 list-disc list-inside leading-relaxed">
              <li><strong className="text-[#123B5D] dark:text-white">Mudança A — Consequências Ocultas (Modo Somente Cartas):</strong> As consequências de movimento (avanço, recuo ou permanência) permanecem estritamente secretas antes da resposta, eliminando qualquer vazamento numérico ou visual nas opções. Apenas após a confirmação pelo jogador a consequência real é revelada e o peão se move no tabuleiro 3D.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Mudança B — Pontuação Secreta (Modo Tabuleiro + Cartas):</strong> As cartas concedem pontuação corporativa secreta (+50 a +150 pts, neutro 0 pts, -50 a -100 pts), acumulada no placar dos jogadores. O movimento físico dos dados permanece 100% independente e preservado.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Estatísticas Globais no Menu de Regras:</strong> Distribuição probabilística real das 70 alternativas do catálogo corporativo (40,0% avanço/pontuação, 17,1% permanência/neutro, 42,9% recuo/penalidade).</li>
            </ul>
          </div>

          {/* Version 1.1.4.1 */}
          <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/18 dark:border-[#87CEEB]/18">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-white text-sm">
                <GitCommit className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" /> Versão 1.1.4.1
              </span>
              <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono">
                Correção Pontual · Somente Cartas
              </span>
            </div>
            <p className="text-xs text-[#1F4E75] dark:text-[#D5ECF8] mb-2">
              Correção e alinhamento do Modo Somente Cartas mantendo preservado o Modo Tabuleiro + Cartas:
            </p>
            <ul className="text-xs text-[#28567B] dark:text-[#A9D1E8] space-y-1.5 list-disc list-inside leading-relaxed">
              <li><strong className="text-[#123B5D] dark:text-white">Tabuleiro 3D Sempre Visível:</strong> O tabuleiro tridimensional com suas 60 casas, geometrias, distritos temáticos, peões e ramificações permanece ativo e visível durante toda a partida no Modo Somente Cartas, sem trocar para telas isoladas.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Deslocamento Orientado pelas Consequências da Decisão:</strong> O modo opera sem dados. A cada turno, a decisão do jogador na carta determina o deslocamento do peão no tabuleiro 3D: avanço (+1 a +3 casas), recuo (-1 a -2 casas) ou permanência (0 casas), com feedbacks analíticos imediatos.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Percurso Válido no Grafo:</strong> O peão percorre as casas e ramificações passo a passo no grafo direcionado, com escolha de bifurcações quando aplicável e contagem estrita de voltas.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Interface Adaptada e Não Obstrutiva:</strong> Inclusão de botão para minimizar a carta ("Espiar o Tabuleiro") com banner de retorno para inspecionar posições e casas em qualquer resolução.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Preservação Integral do Modo Tabuleiro + Cartas:</strong> Rolagem de dados e ativação de cartas ao pousar permanecem 100% inalteradas no Modo A.</li>
            </ul>
          </div>

          {/* Version 1.1.4.0 */}
          <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/18 dark:border-[#87CEEB]/18">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-white text-sm">
                <GitCommit className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" /> Versão 1.1.4.0
              </span>
              <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono">
                Sistema de Cartas & Dois Modos
              </span>
            </div>
            <p className="text-xs text-[#1F4E75] dark:text-[#D5ECF8] mb-2">
              Implementação do sistema de cartas de desafios corporativos e arquitetura com dois modos de jogo:
            </p>
            <ul className="text-xs text-[#28567B] dark:text-[#A9D1E8] space-y-1.5 list-disc list-inside leading-relaxed">
              <li><strong className="text-[#123B5D] dark:text-white">Dois Modos Selecionáveis na Tela Inicial:</strong> Suporte ao <em>Modo A (Tabuleiro + Cartas)</em> e ao <em>Modo B (Somente Cartas)</em>.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Banco Oficial de Cartas Corporativas:</strong> Desafios estruturados em 7 pilares estratégicos, com situações de mercado reais e pedagógicas.</li>
              <li><strong className="text-[#123B5D] dark:text-white">Formatos Múltipla Escolha e Debate Aberto:</strong> Cartas com alternativas de ação e feedbacks analíticos imediatos, além de cartas com roteiro de debate para facilitação em grupo.</li>
            </ul>
          </div>

          {/* Version 1.1.3.2 */}
          <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-white text-sm">
                <GitCommit className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" /> Versão 1.1.3.2
              </span>
              <span className="text-[11px] text-[#3B82B5] dark:text-[#93C5DF] font-mono">
                Controle de Bifurcações & Topologia
              </span>
            </div>
            <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
              Controle customizável de bifurcações, separação topológica corrigida e equilíbrio matemático de atalhos.
            </p>
          </div>

          {/* Version 1.1.3.1 & Earlier */}
          <div className="p-3.5 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#123B5D] dark:text-white text-xs">
                <GitCommit className="w-3.5 h-3.5 text-[#3B82B5] dark:text-[#87CEEB]" /> Versões 1.0.0 – 1.1.3.1
              </span>
              <span className="text-[10px] text-[#3B82B5] dark:text-[#93C5DF] font-mono">
                Fundação 3D & Ramificações Procedurais
              </span>
            </div>
            <p className="text-xs text-[#28567B] dark:text-[#A9D1E8] leading-relaxed">
              Tabuleiro 3D com iluminação calibrada, câmera adaptativa para celulares e desktops, peões geométricos, turnos locais e validação formal de grafo.
            </p>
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
