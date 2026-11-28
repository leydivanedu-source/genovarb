import React from 'react';
import { X } from 'lucide-react';
import { sounds } from '../audio/soundEffects';
import { DEVELOPERS } from './OpeningVideoSplash';

const TOOLS = ['Google AI Studio', 'GPT Work', 'GPT Codex', 'Lovable', 'VS Code', 'Antigravity'];
const MODELS = [
  'GPT 5.6 Luna',
  'GPT 6 Luna',
  'Gemini 3.8 Flash',
  'Gemini 4 Argon',
  'Gemini 4 Hydrogen',
  'Gemini 4 Néon',
];

const SECTIONS: { title: string; items: string[] }[] = [
  { title: 'Desenvolvido por', items: DEVELOPERS },
  { title: 'Ferramentas utilizadas', items: TOOLS },
  { title: 'Modelos utilizados', items: MODELS },
];

export const CreditsRoll: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-[60] bg-[#081726] overflow-hidden animate-fadeIn"
    role="dialog"
    aria-modal="true"
    aria-label="Créditos"
  >
    <button
      type="button"
      onClick={() => { sounds.playClick(); onClose(); }}
      className="absolute top-4 right-4 z-10 p-2.5 rounded-xl bg-[#0D2338]/85 hover:bg-[#123B5D] border border-[#87CEEB]/25 text-white cursor-pointer"
      aria-label="Fechar créditos"
    >
      <X className="w-5 h-5" />
    </button>
    <div className="absolute inset-x-0 top-0 h-24 z-[5] bg-linear-to-b from-[#081726] to-transparent pointer-events-none" />
    <div className="absolute inset-x-0 bottom-0 h-24 z-[5] bg-linear-to-t from-[#081726] to-transparent pointer-events-none" />
    <div className="genova-credits-roll flex flex-col items-center gap-14 px-6 text-center" onAnimationEnd={onClose}>
      <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-[0.2em] text-white">GENOVA</p>
      {SECTIONS.map((section) => (
        <section key={section.title} className="flex flex-col gap-3">
          <h3 className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.3em] text-[#87CEEB]">
            {section.title}
          </h3>
          <ul className="flex flex-col gap-2">
            {section.items.map((item) => (
              <li key={item} className="font-display text-lg sm:text-2xl font-bold text-white">{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="font-display text-xs font-bold tracking-[0.2em] text-[#87CEEB] uppercase">Construa. Invista. Decida.</p>
    </div>
  </div>
);
