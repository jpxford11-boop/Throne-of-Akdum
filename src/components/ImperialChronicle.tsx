import React, { useState } from 'react';
import { ScrollText, ChevronUp, ChevronDown } from 'lucide-react';
import { ChronicleEntry } from '../game/data';

interface ImperialChronicleProps {
  entries: ChronicleEntry[];
}

export const ImperialChronicle: React.FC<ImperialChronicleProps> = ({ entries }) => {
  const [expanded, setExpanded] = useState(false);

  const latest = entries[0];

  const getToneColor = (tone: ChronicleEntry['tone']) => {
    switch (tone) {
      case 'war':
        return 'text-[#f39e8e]';
      case 'favor':
        return 'text-[#89e0aa]';
      case 'warning':
        return 'text-[#f8c670]';
      default:
        return 'text-[#dfd1b4]';
    }
  };

  return (
    <section
      aria-label="Imperial Chronicle"
      className={`pointer-events-auto fixed bottom-3 left-4 z-20 overflow-hidden rounded border border-[#c5a059]/60 bg-[#12161c]/95 text-[#efe3c8] shadow-[0_10px_24px_rgba(0,0,0,0.75)] transition-all duration-150 ${
        expanded ? 'w-80' : 'max-w-68'
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[#ffffff]/5 transition-colors cursor-pointer"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <ScrollText className="h-3.5 w-3.5 shrink-0 text-[#c5a059]" aria-hidden="true" />
          <span className="font-display text-[10.5px] font-bold tracking-wide text-[#f2d482] shrink-0">
            Chronicle
          </span>
          {!expanded && latest && (
            <span className={`truncate text-[10.5px] ${getToneColor(latest.tone)}`}>
              · M{latest.month}: {latest.text}
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#bfa980]" aria-hidden="true" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#bfa980]" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="max-h-44 overflow-y-auto border-t border-[#c5a059]/25 px-3 py-2 space-y-1.5">
          {entries.length === 0 ? (
            <div className="text-xs text-[#9c8c71]">No dispatches recorded yet.</div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2 text-xs leading-snug border-b border-[#c5a059]/10 pb-1 last:border-b-0 last:pb-0"
              >
                <span className="shrink-0 font-display text-[10px] font-bold tabular-nums text-[#c5a059] mt-0.5">
                  M{entry.month}
                </span>
                <span className={getToneColor(entry.tone)}>{entry.text}</span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
};
