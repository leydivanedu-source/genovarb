import React from 'react';
import genovaLogoAsset from '@/assets/genova-logo.png.asset.json';

interface GenovaLogoProps {
  compact?: boolean;
  showTagline?: boolean;
}

export const GenovaLogo: React.FC<GenovaLogoProps> = ({
  compact = false,
  showTagline = true,
}) => {
  return (
    <div className={`flex flex-col ${compact ? 'items-center text-center' : 'items-start text-left'}`}>
      <div className="flex items-center gap-3">
        {/* Emblem: Clean geometric isometric corporate skyline / board tile mark */}
        <img src={genovaLogoAsset.url} alt="" aria-hidden="true" className={`shrink-0 object-contain drop-shadow-[0_6px_16px_rgba(59,130,181,0.35)] ${compact ? 'w-11 h-11' : 'w-14 h-14'}`} />

        <div className="flex flex-col">
          <h1
            className={`font-display font-extrabold tracking-[0.14em] leading-none text-[#123B5D] dark:text-white ${
              compact ? 'text-2xl' : 'text-3xl sm:text-[2.35rem]'
            }`}
          >
            GENOVA
          </h1>
          {!compact && (
            <span className="mt-1 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#3B82B5] dark:text-[#87CEEB]">
              Estratégia &amp; Tabuleiro
            </span>
          )}
        </div>
      </div>

      {showTagline && (
        <p
          className={`font-medium text-[#1F4E75] dark:text-[#D5ECF8] tracking-tight ${
            compact ? 'mt-1.5 text-xs' : 'mt-3 text-sm sm:text-[15px]'
          }`}
        >
          O mercado é seu.
        </p>
      )}
    </div>
  );
};
