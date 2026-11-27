import React from 'react';
import {
  X,
  BookOpen,
  Sparkles,
  Layers,
  CheckCircle2,
  GitFork,
  Compass,
  ShieldCheck,
  Trophy,
  AlertTriangle,
  AlertOctagon,
} from 'lucide-react';
import { sounds } from '../audio/soundEffects';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TOPIC_ITEMS = [
  {
    num: '1.',
    title: 'Inovação & Tecnologia',
    desc: 'Computadores modernos e robôs inteligentes para ajudar o trabalho.',
  },
  {
    num: '2.',
    title: 'Empreendedorismo',
    desc: 'Criar produtos novos, testar ideias e conquistar clientes fiéis.',
  },
  {
    num: '3.',
    title: 'Estratégia da Empresa',
    desc: 'Fazer a empresa crescer com segurança e vencer a concorrência.',
  },
  {
    num: '4.',
    title: 'Gestão de Equipes',
    desc: 'Cuidar dos funcionários, organizar tarefas e atender bem os clientes.',
  },
  {
    num: '5.',
    title: 'Dinheiro & Riscos',
    desc: 'Cuidar do dinheiro no caixa, não gastar à toa e evitar dívidas perigosas.',
  },
  {
    num: '6.',
    title: 'Negociação & Parcerias',
    desc: 'Conversar e fazer bons acordos onde os dois lados saem ganhando.',
  },
  {
    num: '7.',
    title: 'Honestidade & Meio Ambiente',
    desc: 'Proteger os dados das pessoas, não poluir rios e sempre falar a verdade.',
    spanFull: true,
  },
];

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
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
      aria-labelledby="rules-modal-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#123B5D]/35 dark:bg-slate-950/75 backdrop-blur-sm select-none ${
        isClosing ? 'animate-fadeOut' : 'animate-fadeIn'
      }`}
    >
      <div
        className={`relative w-full max-w-2xl rounded-3xl bg-white/95 dark:bg-[#0D2338]/95 backdrop-blur-2xl border border-[#3B82B5]/20 dark:border-[#87CEEB]/25 shadow-[0_24px_64px_rgba(18,59,93,0.26)] dark:shadow-[0_24px_64px_rgba(2,10,20,0.8)] overflow-hidden flex flex-col max-h-[88vh] ${
          isClosing ? 'animate-modalExit' : 'animate-modalEnter'
        }`}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#3B82B5]/15 dark:border-[#87CEEB]/15 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-[#87CEEB]/25 dark:bg-[#87CEEB]/15 text-[#123B5D] dark:text-[#87CEEB] border border-[#3B82B5]/25 dark:border-[#87CEEB]/30 shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="rules-modal-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#123B5D] dark:text-white truncate"
              >
                Como Jogar — Regras Fáceis
              </h2>
              <p className="text-xs text-[#3B82B5] dark:text-[#93C5DF]">
                Guia rápido das mecânicas, modos e decisões da partida.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Fechar regras"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#3B82B5] hover:text-[#123B5D] hover:bg-[#87CEEB]/20 dark:text-[#93C5DF] dark:hover:text-white dark:hover:bg-[#87CEEB]/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto custom-scrollbar text-sm text-[#1F4E75] dark:text-[#D5ECF8]">
          {/* 1. Objetivo do Jogo */}
          <div className="space-y-1.5">
            <h3 className="font-display font-extrabold text-[#123B5D] dark:text-white text-base">
              1. Qual é o objetivo do jogo?
            </h3>
            <p className="text-[#28567B] dark:text-[#A9D1E8] leading-relaxed text-xs sm:text-sm">
              O <strong className="text-[#123B5D] dark:text-white">GENOVA</strong> ensina você e seus amigos a cuidarem de uma empresa de verdade! Durante a partida, vocês vão tomar decisões sobre dinheiro, tecnologia, funcionários e respeito aos clientes e à natureza. Quem fizer as escolhas mais inteligentes ganha pontos e avança no jogo!
            </p>
          </div>

          {/* 2. Os Dois Modos de Jogo */}
          <div className="rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 p-4 space-y-3">
            <h4 className="font-bold text-[#123B5D] dark:text-white uppercase tracking-wider text-xs font-mono flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB]" />
              <span>Dois Modos para Escolher no Início</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-[#0D2338]/85 border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 space-y-1.5">
                <div className="font-display font-bold text-[#123B5D] dark:text-[#87CEEB] flex items-center gap-1.5 text-xs sm:text-sm">
                  <Compass className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                  <span>Modo A — Tabuleiro + Cartas (Com Dados)</span>
                </div>
                <div className="text-[#28567B] dark:text-[#A9D1E8] leading-relaxed space-y-1">
                  <p>
                    • <strong className="text-[#123B5D] dark:text-white">Jogue os Dados:</strong> Os dois dados dizem quantas casas seu peão vai andar pelo tabuleiro.
                  </p>
                  <p>
                    • <strong className="text-[#123B5D] dark:text-white">Ganhe Pontos nas Cartas:</strong> Ao parar em uma casa com desafio, responda à pergunta. Boas escolhas dão pontos (+50 a +150 pts), e escolhas ruins tiram pontos!
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-[#0D2338]/85 border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 space-y-1.5">
                <div className="font-display font-bold text-[#123B5D] dark:text-[#87CEEB] flex items-center gap-1.5 text-xs sm:text-sm">
                  <Sparkles className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
                  <span>Modo B — Somente Cartas (Sem Dados)</span>
                </div>
                <div className="text-[#28567B] dark:text-[#A9D1E8] leading-relaxed space-y-1">
                  <p>
                    • <strong className="text-[#123B5D] dark:text-white">Sem Dados:</strong> Uma situação da empresa aparece na sua vez.
                  </p>
                  <p>
                    • <strong className="text-[#123B5D] dark:text-white">Sua Resposta Move o Peão:</strong> Se você escolher a melhor saída, seu peão anda para frente (+1 a +3 casas). Se escolher algo perigoso, ele volta para trás (-1 ou -2 casas)!
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Tela de Resultado */}
          <div className="space-y-2.5">
            <h4 className="font-display font-extrabold text-[#123B5D] dark:text-white text-sm sm:text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
              <span>3. O que acontece depois de responder?</span>
            </h4>
            <p className="text-[#28567B] dark:text-[#A9D1E8] text-xs sm:text-sm leading-relaxed">
              Logo após responder à carta, uma <strong className="text-[#123B5D] dark:text-white">Tela de Resultado</strong> mostra como foi a sua decisão com uma de três notas:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>Parabéns!</span>
                </div>
                <p className="text-[#1F4E75] dark:text-[#D5ECF8] leading-snug">
                  A melhor decisão para a empresa! Ganha o máximo de pontos ou casas.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Resposta Razoável</span>
                </div>
                <p className="text-[#1F4E75] dark:text-[#D5ECF8] leading-snug">
                  Uma escolha boa, mas que tinha alternativas melhores ou pontos fracos.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/35 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-300">
                  <AlertOctagon className="w-4 h-4 shrink-0" />
                  <span>Incorreta ou Prejudicial</span>
                </div>
                <p className="text-[#1F4E75] dark:text-[#D5ECF8] leading-snug">
                  Cuidado! Essa escolha trouxe prejuízo, riscos ou problemas graves para a empresa.
                </p>
              </div>
            </div>
            <div className="text-[#28567B] dark:text-[#A9D1E8] text-xs pt-1 space-y-1 leading-relaxed">
              <p>
                • <strong className="text-[#123B5D] dark:text-white">Placar ao Vivo:</strong> Mostra em tempo real o saldo, saúde, pontos e casas de cada jogador.
              </p>
              <p>
                • <strong className="text-[#123B5D] dark:text-white">Passar a vez:</strong> Leia a explicação educativa com calma e clique em <em>Continuar</em> para passar a vez para o próximo colega.
              </p>
            </div>
          </div>

          {/* 4. Caminhos Divididos */}
          <div className="p-4 rounded-2xl bg-[#87CEEB]/15 dark:bg-[#123B5D]/60 border border-[#3B82B5]/25 dark:border-[#87CEEB]/25 space-y-1.5 text-xs sm:text-sm">
            <h4 className="font-display font-bold text-[#123B5D] dark:text-white flex items-center gap-1.5">
              <GitFork className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
              <span>4. Caminhos Divididos (Atalhos e Bifurcações)</span>
            </h4>
            <p className="text-[#28567B] dark:text-[#A9D1E8] text-xs leading-relaxed">
              No tabuleiro, existem lugares onde a pista se divide. Uma janela vai aparecer perguntando por onde você quer ir. Você pode seguir pelo <strong className="text-[#123B5D] dark:text-white">caminho normal</strong> ou pegar um <strong className="text-[#123B5D] dark:text-white">caminho alternativo (atalho)</strong> com novas oportunidades!
            </p>
          </div>

          {/* 5. Os 7 Assuntos do Jogo */}
          <div className="space-y-2.5 text-xs sm:text-sm">
            <h4 className="font-display font-extrabold text-[#123B5D] dark:text-white text-sm sm:text-base flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#3B82B5] dark:text-[#87CEEB] shrink-0" />
              <span>5. Os 7 Assuntos Importantes do Jogo</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {TOPIC_ITEMS.map((topic) => (
                <div
                  key={topic.num}
                  className={`p-3 rounded-2xl bg-[#F4F9FC] dark:bg-[#081726]/70 border border-[#3B82B5]/15 dark:border-[#87CEEB]/15 ${
                    topic.spanFull ? 'sm:col-span-2' : ''
                  }`}
                >
                  <strong className="text-[#123B5D] dark:text-[#87CEEB] block font-mono mb-0.5">
                    {topic.num} {topic.title}
                  </strong>
                  <span className="text-[#28567B] dark:text-[#A9D1E8] leading-snug">
                    {topic.desc}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-[#3B82B5]/15 dark:border-[#87CEEB]/15 bg-[#F4F9FC]/75 dark:bg-[#081726]/55 flex justify-end shrink-0">
          <button
            type="button"
            onClick={handleRequestClose}
            className="min-h-[44px] px-5 py-2.5 bg-[#87CEEB] hover:bg-[#72C3E6] active:scale-[0.985] text-[#123B5D] font-extrabold rounded-xl transition-all cursor-pointer shadow-[0_8px_20px_rgba(59,130,181,0.28)] text-sm"
          >
            Entendi! Vamos Jogar
          </button>
        </div>
      </div>
    </div>
  );
};
