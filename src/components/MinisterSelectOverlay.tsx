import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { MINISTERS, MINISTER_ORDER, MinisterId } from '../game/data';
import { PROVINCES } from '../game/provinces';
import { MinisterIconSvg } from './MinisterIconSvg';

interface MinisterSelectOverlayProps {
  onSelectMinister: (id: MinisterId) => void;
  onBackHome: () => void;
}

export const MinisterSelectOverlay: React.FC<MinisterSelectOverlayProps> = ({
  onSelectMinister,
  onBackHome,
}) => {
  const [pickedId, setPickedId] = useState<MinisterId>('mint_master');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aksum-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090c11]/82 p-4"
    >
      <div className="w-full max-w-4xl rounded-md border border-[#c5a059]/70 bg-gradient-to-b from-[#1a2029]/98 to-[#10141a]/99 p-6 md:p-8 shadow-[0_28px_64px_rgba(0,0,0,0.88)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#c99e3c]/25 pb-5">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-1.5 rounded border border-[#6e5324]/70 bg-[#1a130e] px-3 py-1.5 font-display text-xs font-semibold text-[#cbb894] hover:border-[#d4af37] hover:text-[#f8e4b0] transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>

          <div className="text-center flex-1">
            <div className="text-xs tracking-[0.22em] uppercase text-[#c7a663]">
              Choose Your Faction
            </div>
            <h1
              id="aksum-title"
              className="mt-1 font-display text-2xl md:text-3xl font-bold tracking-wide text-[#f6e1aa]"
            >
              The 4 Aksumite Ministers
            </h1>
          </div>

          <div className="w-16 hidden sm:block" aria-hidden="true" />
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {MINISTER_ORDER.map((id) => {
            const m = MINISTERS[id];
            const isSelected = pickedId === id;
            const seatName = PROVINCES[m.startProvince].name;

            return (
              <button
                key={id}
                type="button"
                onClick={() => setPickedId(id)}
                className={`group relative flex flex-col items-start rounded-md p-4 text-left transition-all duration-150 cursor-pointer border ${
                  isSelected
                    ? 'border-[#e8c25c] bg-[#2a1f16] shadow-[0_0_24px_rgba(212,175,55,0.22)]'
                    : 'border-[#634b28]/60 bg-[#1a130e]/85 hover:border-[#b8913c] hover:bg-[#231912]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#d4af37] shadow-md"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${m.colorPrimary}, ${m.colorDark})`,
                    }}
                  >
                    <MinisterIconSvg icon={m.icon} className="h-6 w-6 text-[#f8df8c]" />
                  </div>
                  <span className="text-xs font-medium text-[#b8a584]">
                    Core: {seatName}
                  </span>
                </div>

                <h2 className="mt-3.5 font-display text-sm font-bold leading-snug text-[#f5e3b5]">
                  {m.name}
                </h2>

                <div className="mt-1.5 text-sm font-semibold text-[#e6c05a]">
                  {m.bonusLabel}
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[#beb095]">
                  {m.bonusDetail}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#c99e3c]/25 pt-5">
          <div className="text-sm text-[#cbb998]">
            Selected:{' '}
            <span className="font-display font-semibold text-[#f6dfa0]">
              {MINISTERS[pickedId].name}
            </span>{' '}
            <span className="text-[#9e8d70]">·</span>{' '}
            <span>Home Core at {PROVINCES[MINISTERS[pickedId].startProvince].name}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectMinister(pickedId)}
            className="brass-button rounded px-7 py-2.5 font-display text-sm font-bold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Game
          </button>
        </div>
      </div>
    </div>
  );
};
