import React from 'react';
import { Compass, SkipForward, CheckCircle2, Play, Home } from 'lucide-react';

export interface TutorialStepInfo {
  step: number;
  title: string;
  instruction: string;
}

interface TutorialCoachOverlayProps {
  active: boolean;
  step: number; // 1..5, or 6 = complete
  subHint?: string;
  onSkip: () => void;
  onEnterEmpire: () => void;
  onReturnHome: () => void;
}

const STEPS: TutorialStepInfo[] = [
  {
    step: 1,
    title: 'Inspect & Fog of War',
    instruction:
      'Click your home port of Adulis on the map to open the Province Drawer and view local power blocs.',
  },
  {
    step: 2,
    title: 'Recruit Aksumite Forces',
    instruction:
      'Spend Gold in Adulis’s drawer to recruit Highland Spearmen or War Elephants.',
  },
  {
    step: 3,
    title: 'Expand & Sway 3-Bloc Influence',
    instruction:
      'Move your army into neutral Qohaito and click Sway Local Bloc to convert 1 of the 3 influence pips.',
  },
  {
    step: 4,
    title: 'Court Cards & Monolithic Stelae',
    instruction:
      'Play 1 Court Card from your tucked hand at the bottom OR start constructing a Granite Stela (Obelisk).',
  },
  {
    step: 5,
    title: 'Battle Bridge & End Month',
    instruction:
      'Sail from Adulis across the Red Sea onto Muza to resolve the Battle Clash & JSON Export Bridge, then click End Month.',
  },
];

export const TutorialCoachOverlay: React.FC<TutorialCoachOverlayProps> = ({
  active,
  step,
  subHint,
  onSkip,
  onEnterEmpire,
  onReturnHome,
}) => {
  if (!active) return null;

  if (step >= 6) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-complete-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c11]/84 p-4"
      >
        <div className="w-full max-w-md rounded-md border border-[#c5a059] bg-gradient-to-b from-[#1a2029] to-[#10141a] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#c5a059] bg-[#182c21] text-[#83e0a8]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-3 font-display text-xs font-bold tracking-[0.2em] uppercase text-[#c5a059]">
            Royal Proving Grounds
          </div>
          <h2
            id="tutorial-complete-title"
            className="mt-1 font-display text-xl font-bold text-[#f7e4b2]"
          >
            TRAINING COMPLETE — ENTER THE EMPIRE
          </h2>
          <p className="mt-2 text-sm text-[#c7b99b]">
            You have mastered Fog of War scouting, Aksumite recruitment, 3-Bloc influence, Court
            Cards, Granite Stelae, and the Battle JSON Bridge.
          </p>

          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onReturnHome}
              className="flex flex-1 items-center justify-center gap-1.5 rounded border border-[#7c612b] bg-[#161b22] px-4 py-2.5 font-display text-xs font-bold uppercase text-[#e6d5af] hover:border-[#c5a059] cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Main Menu</span>
            </button>

            <button
              type="button"
              onClick={onEnterEmpire}
              className="brass-button flex flex-1 items-center justify-center gap-1.5 rounded px-4 py-2.5 font-display text-xs font-bold uppercase whitespace-nowrap cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Begin Campaign</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const current = STEPS[Math.min(STEPS.length - 1, Math.max(0, step - 1))];

  return (
    <aside
      aria-label="Royal Advisor Tutorial"
      className="pointer-events-auto fixed top-15 left-4 z-30 w-80 rounded border border-[#c5a059] bg-[#12161c]/96 p-3.5 text-[#efe3c8] shadow-[0_14px_34px_rgba(0,0,0,0.8)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#c5a059]/25 pb-2">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[#e6be58]" aria-hidden="true" />
          <span className="font-display text-[11px] font-bold tracking-wider uppercase text-[#e6be58]">
            Royal Proving Grounds · {current.step}/5
          </span>
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="flex items-center gap-1 rounded border border-[#6e5628] bg-[#191f28] px-2 py-0.5 font-display text-[10px] font-semibold text-[#cbb894] hover:border-[#c5a059] hover:text-white cursor-pointer"
        >
          <span>Skip Tutorial</span>
          <SkipForward className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>

      {/* Step progress dots */}
      <div className="mt-2 flex items-center gap-1.5">
        {STEPS.map((s) => (
          <div
            key={s.step}
            className={`h-1 flex-1 rounded-full ${
              s.step < current.step
                ? 'bg-[#68c78d]'
                : s.step === current.step
                  ? 'bg-[#e6be58]'
                  : 'bg-[#2a313d]'
            }`}
          />
        ))}
      </div>

      <h3 className="mt-2.5 font-display text-sm font-bold text-[#f7e5b4]">
        {current.step}. {current.title}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[#d2c5aa]">{current.instruction}</p>

      {subHint && (
        <div className="mt-2 rounded border border-[#c5a059]/35 bg-[#19202b] px-2.5 py-1.5 text-[11px] font-semibold text-[#f8de93]">
          {subHint}
        </div>
      )}
    </aside>
  );
};
