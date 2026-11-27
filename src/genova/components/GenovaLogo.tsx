import React from 'react';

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
        <div
          className={`relative shrink-0 flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#87CEEB] via-[#3B82B5] to-[#123B5D] shadow-[0_8px_20px_rgba(59,130,181,0.32)] border border-white/50 dark:border-[#87CEEB]/35 ${
            compact ? 'w-10 h-10' : 'w-12 h-12'
          }`}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 36"
            fill="none"
            className={compact ? 'w-6 h-6' : 'w-7 h-7'}
          >
            {/* Isometric board base */}
            <path
              d="M18 29L6 22.5L18 16L30 22.5L18 29Z"
              fill="#FFFFFF"
              fillOpacity="0.22"
            />
            {/* Three ascending geometric towers representing strategy & corporate growth */}
            <path
              d="M11 22V14L15 11.8V24.2L11 22Z"
              fill="#FFFFFF"
              fillOpacity="0.92"
            />
            <path
              d="M16.5 25V8.5L21 6L21 27.2L16.5 25Z"
              fill="#FFFFFF"
            />
            <path
              d="M21 6L25 8.2V24.8L21 27.2V6Z"
              fill="#87CEEB"
            />
            {/* Highlight roof cap */}
            <path
              d="M18 4.2L22.5 6.7L18 9.2L13.5 6.7L18 4.2Z"
              fill="#FFFFFF"
              fillOpacity="0.95"
            />
          </svg>
        </div>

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
