import React from 'react';
import { Crown, Coins, MapPin, RotateCcw, Home } from 'lucide-react';
import { MINISTERS, MinisterId, VictoryReason } from '../game/data';

interface CampaignEndModalProps {
  visible: boolean;
  victoryReason: VictoryReason | null;
  playerMinisterId: MinisterId;
  controlledCount: number;
  coreCount: number;
  gold: number;
  favor: number;
  onPlayAgain: () => void;
  onReturnHome: () => void;
}

function getVictoryCopy(reason: VictoryReason | null): { title: string; subtitle: string } {
  switch (reason) {
    case 'IMPERIAL_FAVOR':
      return {
        title: 'Ascendant of the Throne',
        subtitle: 'You reached 100 Imperial Favor and claimed the uncontested Aksumite crown.',
      };
    case 'TOTAL_CONQUEST':
      return {
        title: 'Supreme Conqueror of Aksum',
        subtitle: 'You seized Aksum and all four Home Core Capitals by force of arms.',
      };
    case 'RED_SEA_MONOPOLY':
      return {
        title: 'Sovereign of the Erythraean Sea',
        subtitle: 'All six Red Sea and Gulf of Aden ports answer exclusively to your fleet.',
      };
    default:
      return {
        title: 'Month 18 Regency Concluded',
        subtitle: 'Your 18-month tenure across the Aksumite Highlands and Red Sea has ended.',
      };
  }
}

export const CampaignEndModal: React.FC<CampaignEndModalProps> = ({
  visible,
  victoryReason,
  playerMinisterId,
  controlledCount,
  coreCount,
  gold,
  favor,
  onPlayAgain,
  onReturnHome,
}) => {
  if (!visible) return null;

  const minister = MINISTERS[playerMinisterId];
  const copy = getVictoryCopy(victoryReason);
  const regencyScore = controlledCount * 10 + coreCount * 15 + favor + Math.floor(gold / 5);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-heading"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090c11]/84 p-4"
    >
      <div className="w-full max-w-md rounded-md border border-[#c5a059]/75 bg-gradient-to-b from-[#1a2029] to-[#10141a] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
        <div className="text-xs tracking-[0.2em] uppercase text-[#c9a34c]">
          {minister.name}
        </div>
        <h2 id="end-heading" className="mt-1.5 font-display text-2xl font-bold text-[#f7e4b2]">
          {copy.title}
        </h2>
        <p className="mt-1.5 text-sm text-[#c7b799]">{copy.subtitle}</p>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded border border-[#c99e3c]/25 bg-[#17110d] p-3">
            <MapPin className="mx-auto h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <div className="mt-1.5 font-display text-lg font-bold tabular-nums text-[#f5e3b5]">
              {controlledCount} / 18
            </div>
            <div className="text-[11px] text-[#a29176]">Provinces ({coreCount} Core)</div>
          </div>

          <div className="rounded border border-[#c99e3c]/25 bg-[#17110d] p-3">
            <Coins className="mx-auto h-4 w-4 text-[#e2b94c]" aria-hidden="true" />
            <div className="mt-1.5 font-display text-lg font-bold tabular-nums text-[#f8db81]">
              {gold}
            </div>
            <div className="text-[11px] text-[#a29176]">Aksumite Gold</div>
          </div>

          <div className="rounded border border-[#c99e3c]/25 bg-[#17110d] p-3">
            <Crown className="mx-auto h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <div className="mt-1.5 font-display text-lg font-bold tabular-nums text-[#f5e3b5]">
              {favor}/100
            </div>
            <div className="text-[11px] text-[#a29176]">Regency: {regencyScore}</div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onReturnHome}
            className="flex flex-1 items-center justify-center gap-2 rounded border border-[#7d6028] bg-[#1c1611] px-4 py-2.5 font-display text-xs font-bold tracking-wider uppercase text-[#e7d6b0] hover:border-[#d4af37] cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home Screen</span>
          </button>

          <button
            type="button"
            onClick={onPlayAgain}
            className="brass-button flex flex-1 items-center justify-center gap-2 rounded px-4 py-2.5 font-display text-xs font-bold tracking-wider uppercase whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    </div>
  );
};
