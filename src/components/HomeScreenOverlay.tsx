import React from 'react';
import { BookOpen, Play, RotateCcw, Compass } from 'lucide-react';

interface HomeScreenOverlayProps {
  hasSavedGame: boolean;
  savedSummary?: string;
  onBeginCampaign: () => void;
  onStartTutorial: () => void;
  onOpenRulebook: () => void;
  onContinueReign: () => void;
  onOpenSkirmish?: () => void;
}

const SteleVector: React.FC<{ flip?: boolean }> = ({ flip = false }) => (
  <svg
    viewBox="0 0 64 180"
    className={`h-32 w-12 md:h-40 md:w-14 shrink-0 drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)] ${
      flip ? '-scale-x-100' : ''
    }`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="steleStone" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#D7C39A" />
        <stop offset="55%" stopColor="#9A835C" />
        <stop offset="100%" stopColor="#5C4930" />
      </linearGradient>
    </defs>
    <rect
      x="10"
      y="160"
      width="44"
      height="14"
      rx="2"
      fill="#463521"
      stroke="#C89E3C"
      strokeWidth="1.5"
    />
    <path
      d="M17 160 L22 24 A10 10 0 0 1 42 24 L47 160 Z"
      fill="url(#steleStone)"
      stroke="#D4AF37"
      strokeWidth="1.4"
    />
    {[42, 62, 82, 102, 122].map((y) => (
      <g key={y} stroke="#3B2915" strokeWidth="1.1" fill="rgba(42, 26, 12, 0.45)">
        <rect x="26" y={y} width="12" height="10" rx="1" />
        <line x1="23" y1={y - 3} x2="41" y2={y - 3} stroke="#D9BA6C" strokeWidth="0.9" />
      </g>
    ))}
    <rect
      x="26"
      y="138"
      width="12"
      height="22"
      fill="#2F1F10"
      stroke="#D4AF37"
      strokeWidth="1"
    />
  </svg>
);

export const HomeScreenOverlay: React.FC<HomeScreenOverlayProps> = ({
  hasSavedGame,
  savedSummary,
  onBeginCampaign,
  onStartTutorial,
  onOpenRulebook,
  onContinueReign,
  onOpenSkirmish,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-aksum-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090c11]/78 p-4"
    >
      <div className="relative w-full max-w-2xl rounded-md border border-[#c5a059]/75 bg-gradient-to-b from-[#1a2029]/98 via-[#141820]/98 to-[#0e1117]/99 px-6 py-8 md:px-10 md:py-10 shadow-[0_32px_80px_rgba(0,0,0,0.92)]">
        <div className="pointer-events-none absolute inset-2.5 rounded border border-[#c5a059]/25" />

        <div className="relative flex items-center justify-center gap-5 md:gap-8 text-center">
          <SteleVector />

          <div className="max-w-md">
            <div className="font-display text-[11px] font-semibold tracking-[0.26em] uppercase text-[#c7a35a]">
              Royal Aksumite Cartography · 100–940 CE
            </div>
            <h1
              id="home-aksum-title"
              className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-[#fff2be] via-[#e6be58] to-[#9b711b] drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)]"
            >
              THRONE OF AKSUM: 18 MONTHS
            </h1>
            <p className="mt-2 font-body text-base md:text-lg italic text-[#decba6]">
              Succession Crisis Across the Ethiopian Highlands &amp; Red Sea
            </p>
          </div>

          <SteleVector flip />
        </div>

        <div className="relative mx-auto mt-8 flex max-w-sm flex-col gap-3">
          <button
            type="button"
            onClick={onBeginCampaign}
            className="brass-button flex w-full items-center justify-center gap-2.5 rounded px-6 py-3.5 font-display text-sm font-bold tracking-wider uppercase whitespace-nowrap cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>BEGIN CAMPAIGN</span>
          </button>

          <button
            type="button"
            onClick={onStartTutorial}
            className="flex w-full items-center justify-center gap-2.5 rounded border border-[#c5a059]/85 bg-gradient-to-b from-[#1e2a38] to-[#131b24] px-6 py-3 font-display text-sm font-bold tracking-wider uppercase text-[#f6e4b8] shadow-md hover:border-[#ffe28a] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Compass className="h-4 w-4 text-[#e6be58]" aria-hidden="true" />
            <span>PLAYABLE TUTORIAL</span>
          </button>

          {onOpenSkirmish && (
            <button
              type="button"
              onClick={onOpenSkirmish}
              className="flex w-full items-center justify-center gap-2.5 rounded border border-[#c5a059]/85 bg-gradient-to-b from-[#2b1d18] to-[#1a120f] px-6 py-3 font-display text-sm font-bold tracking-wider uppercase text-[#f6e4b8] shadow-md hover:border-[#ffe28a] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>TACTICAL BATTLE SKIRMISH</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenRulebook}
            className="flex w-full items-center justify-center gap-2.5 rounded border border-[#8e6f30]/75 bg-gradient-to-b from-[#1d222b] to-[#13161c] px-6 py-3 font-display text-sm font-bold tracking-wider uppercase text-[#f3dfb0] shadow-md hover:border-[#c5a059] hover:text-[#fff3cc] transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="h-4 w-4 text-[#c5a059]" aria-hidden="true" />
            <span>IMPERIAL RULEBOOK</span>
          </button>

          <button
            type="button"
            onClick={onContinueReign}
            disabled={!hasSavedGame}
            className={`flex w-full flex-col items-center justify-center rounded border px-6 py-2.5 font-display text-sm font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
              hasSavedGame
                ? 'border-[#8f6f2e]/75 bg-[#1b1f25] text-[#e7d6b0] hover:border-[#d4af37] hover:bg-[#232931] cursor-pointer'
                : 'border-[#4a3b24]/40 bg-[#15110e]/60 text-[#6e624f] cursor-not-allowed opacity-60'
            }`}
          >
            <span className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>CONTINUE REIGN</span>
            </span>
            {hasSavedGame && savedSummary && (
              <span className="mt-0.5 font-body text-xs font-normal normal-case tracking-normal text-[#b5a382]">
                {savedSummary}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
