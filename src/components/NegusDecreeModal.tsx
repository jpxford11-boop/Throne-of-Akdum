import React from 'react';
import { ScrollText } from 'lucide-react';
import { DecreeDef } from '../game/data';

interface NegusDecreeModalProps {
  decree: DecreeDef | null;
  month: number;
  onAcknowledge: () => void;
}

export const NegusDecreeModal: React.FC<NegusDecreeModalProps> = ({
  decree,
  month,
  onAcknowledge,
}) => {
  if (!decree) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="decree-heading"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090c11]/80 p-4"
    >
      <div className="w-full max-w-md rounded-md border border-[#c5a059]/80 bg-gradient-to-b from-[#1a2029] to-[#10141a] p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.92)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#d4af37] bg-[#361614] text-[#f6d983] shadow-inner">
          <ScrollText className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="mt-3 font-display text-xs font-semibold tracking-[0.2em] uppercase text-[#c9a34c]">
          Mad Negus Decree · Month {month}
        </div>
        <h2
          id="decree-heading"
          className="mt-1 font-display text-2xl font-bold text-[#f7e4b2]"
        >
          {decree.title}
        </h2>
        <p className="mt-2 font-body text-sm italic text-[#cbb998]">
          &ldquo;{decree.flavor}&rdquo;
        </p>

        <div className="mt-4 rounded border border-[#c99e3c]/35 bg-[#19130f] px-4 py-3 text-sm font-medium text-[#f5dda1]">
          {decree.effectText}
        </div>

        <button
          type="button"
          onClick={onAcknowledge}
          className="brass-button mt-5 w-full rounded px-5 py-2.5 font-display text-xs font-bold tracking-wider uppercase cursor-pointer"
        >
          Acknowledge Decree
        </button>
      </div>
    </div>
  );
};
