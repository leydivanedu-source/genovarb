import React from 'react';
import { AlertTriangle } from 'lucide-react';

// Data limite de descontinuação do GENOVA, exibida na primeira tela do jogo.
export const DISCONTINUATION_DATE_LABEL = '16 de dezembro de 2026';

/**
 * Aviso de descontinuação exibido na abertura. Não intercepta cliques: a camada
 * que pede "clique para iniciar a abertura" continua funcionando por baixo dele.
 */
export const DiscontinuationNotice: React.FC = () => (
  <div
    role="alert"
    className="pointer-events-none w-full max-w-md rounded-2xl border border-[#F5C87A]/45 bg-[#0D2338]/92 px-4 py-3 text-center shadow-[0_14px_36px_rgba(2,10,20,0.55)] backdrop-blur-md"
  >
    <p className="flex items-center justify-center gap-1.5 font-display text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#F5C87A]">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Aviso importante</span>
    </p>
    <p className="mt-1.5 font-display text-sm font-bold text-white sm:text-base">
      O GENOVA será descontinuado em {DISCONTINUATION_DATE_LABEL}.
    </p>
    <p className="mt-1 text-[11px] text-[#93C5DF] sm:text-xs">
      Depois dessa data o jogo não ficará mais disponível. Aproveite para jogar agora.
    </p>
  </div>
);
