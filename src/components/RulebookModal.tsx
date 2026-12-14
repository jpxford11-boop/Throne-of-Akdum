import React, { useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Crown,
  Anchor,
  Swords,
  ScrollText,
  Shield,
  AlertTriangle,
  Home,
  Coins,
  Compass,
} from 'lucide-react';
import { MINISTERS, MINISTER_ORDER } from '../game/data';
import { MinisterIconSvg } from './MinisterIconSvg';

interface RulebookModalProps {
  visible: boolean;
  inActiveGame: boolean;
  onClose: () => void;
  onStartTutorial?: () => void;
  onReturnHome?: () => void;
}

const TABS = [
  { id: 0, label: '3-Act Crisis & 4 Victory Paths' },
  { id: 1, label: 'Core vs Frontier & 3-Bloc Influence' },
  { id: 2, label: '4 Pillars, Jealousy & Decrees' },
  { id: 3, label: 'Supply, Sieges & Rival Ministers' },
];

export const RulebookModal: React.FC<RulebookModalProps> = ({
  visible,
  inActiveGame,
  onClose,
  onStartTutorial,
  onReturnHome,
}) => {
  const [tab, setTab] = useState(0);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rulebook-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c11]/85 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-[#c5a059]/75 bg-gradient-to-b from-[#1a2029] to-[#10141a] shadow-[0_28px_72px_rgba(0,0,0,0.92)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#c5a059]/30 bg-[#12161c] px-6 py-4">
          <div className="flex items-center gap-3">
            <ScrollText className="h-5 w-5 text-[#c5a059]" aria-hidden="true" />
            <div>
              <h2
                id="rulebook-heading"
                className="font-display text-lg md:text-xl font-bold tracking-wide text-[#f6e0a8]"
              >
                Imperial Rulebook
              </h2>
              <p className="text-xs text-[#b5a383]">
                Throne of Aksum: 18 Months · Master Strategic Codex
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onStartTutorial && (
              <button
                type="button"
                onClick={onStartTutorial}
                className="flex items-center gap-1.5 rounded border border-[#c5a059]/75 bg-[#1b2430] px-3 py-1.5 font-display text-xs font-semibold text-[#f3dfb0] hover:border-[#ffe28a] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5 text-[#e6be58]" aria-hidden="true" />
                <span>Playable Tutorial</span>
              </button>
            )}
            {inActiveGame && onReturnHome && (
              <button
                type="button"
                onClick={onReturnHome}
                className="flex items-center gap-1.5 rounded border border-[#7c5d26] bg-[#181d25] px-3 py-1.5 font-display text-xs font-semibold text-[#ebd7a9] hover:border-[#c5a059] hover:text-[#fff3cc] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Home className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
                <span>Main Menu</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close rulebook"
              className="rounded p-1.5 text-[#b5a383] hover:bg-[#ffffff]/10 hover:text-[#f8e7bf] transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 4 Tabs */}
        <div className="flex flex-wrap border-b border-[#c99e3c]/25 bg-[#16100c] px-4 pt-2.5 gap-1.5">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-t px-3 py-2 font-display text-xs font-bold tracking-wide transition-colors whitespace-nowrap cursor-pointer border-b-2 ${
                  active
                    ? 'border-[#e6be58] bg-[#261c15] text-[#f8e1a6]'
                    : 'border-transparent text-[#9c8b6e] hover:bg-[#201711] hover:text-[#d8c49a]'
                }`}
              >
                {t.id + 1}. {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 text-[#e6d8bc]">
          {tab === 0 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#f3d893]">
                  The 3-Act Succession Crisis (Months 1–18)
                </h3>
                <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded border border-[#c99e3c]/30 bg-[#1a1410] p-3.5">
                    <div className="font-display text-xs font-bold uppercase text-[#88c4d4]">
                      Act I · Months 1–6
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-[#f5e3b5]">
                      Shadow Peace
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#beb095]">
                      Attacking a rival&apos;s Core Territory triggers a{' '}
                      <strong className="text-[#f29589]">-30 Favor Traitor Penalty</strong> and
                      dispatches the Neutral Royal Guard. Expand into Frontiers or play{' '}
                      <em>Plausible Deniability</em>.
                    </p>
                  </div>

                  <div className="rounded border border-[#c99e3c]/30 bg-[#1a1410] p-3.5">
                    <div className="font-display text-xs font-bold uppercase text-[#e2b94c]">
                      Act II · Months 7–12
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-[#f5e3b5]">
                      Writs of Sanction
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#beb095]">
                      Spend <strong className="text-[#f4d474]">80 Gold</strong> in the Province
                      Inspector to purchase a <strong>Royal Writ of Sanction</strong> against an
                      enemy province, legalizing invasion without penalty.
                    </p>
                  </div>

                  <div className="rounded border border-[#c99e3c]/30 bg-[#1a1410] p-3.5">
                    <div className="font-display text-xs font-bold uppercase text-[#e37364]">
                      Act III · Months 13–18
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-[#f5e3b5]">
                      War of Succession
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#beb095]">
                      The Negus falls into a coma and Imperial Peace collapses. Open civil war
                      erupts across all Core and Frontier provinces.
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#c99e3c]/20 pt-4">
                <h3 className="font-display text-base font-bold text-[#f3d893]">
                  4 Victory Paths
                </h3>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-start gap-3 rounded border border-[#c99e3c]/25 bg-[#17120e] p-3">
                    <Crown className="h-5 w-5 shrink-0 text-[#e2b94c]" />
                    <div>
                      <div className="font-display font-bold text-[#f6e0a8]">
                        Chosen Heir (100 Favor)
                      </div>
                      <p className="mt-0.5 text-[#bfb095]">
                        Reach 100 Imperial Favor through Granite Stelae, Royal Tribute, War Spoils,
                        and Negus Obsessions.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded border border-[#c99e3c]/25 bg-[#17120e] p-3">
                    <Anchor className="h-5 w-5 shrink-0 text-[#72cde0]" />
                    <div>
                      <div className="font-display font-bold text-[#f6e0a8]">
                        Red Sea Trade Monopoly
                      </div>
                      <p className="mt-0.5 text-[#bfb095]">
                        Control all 6 Red Sea &amp; Gulf of Aden port provinces simultaneously.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded border border-[#c99e3c]/25 bg-[#17120e] p-3">
                    <Swords className="h-5 w-5 shrink-0 text-[#db6a5e]" />
                    <div>
                      <div className="font-display font-bold text-[#f6e0a8]">Total Conquest</div>
                      <p className="mt-0.5 text-[#bfb095]">
                        Seize Aksum and all 4 Home Core Capitals (Adulis, Yeha, Matara, Zafar).
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded border border-[#c99e3c]/25 bg-[#17120e] p-3">
                    <ScrollText className="h-5 w-5 shrink-0 text-[#7dc49a]" />
                    <div>
                      <div className="font-display font-bold text-[#f6e0a8]">
                        Month 18 Regency Score
                      </div>
                      <p className="mt-0.5 text-[#bfb095]">
                        Highest Regency Score (Provinces, Cores, Gold, and Favor) at Month 18 wins.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 1 && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold text-[#f3d893]">
                Core vs. Frontier &amp; 3-Bloc Provincial Influence
              </h3>
              <p className="text-sm text-[#c7b799]">
                Aksum begins with 4 fortified Home Core Capitals, the Imperial Capital at{' '}
                <strong>Aksum</strong> (guarded by Neutral Royal Guard Strength 12), and 13
                Frontier Provinces. Capturing an unclaimed Frontier starts at{' '}
                <strong className="text-[#f5e3b5]">0/3 influence pips</strong>. Station your army at
                End Month or spend Gold (<em>Sway Local Bloc</em>) to convert the{' '}
                <strong>Nobles</strong>, <strong>Merchants</strong>, and <strong>Clergy</strong>:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded border border-[#c99e3c]/25 bg-[#17120e] p-3.5">
                  <div className="font-display text-sm font-bold text-[#f6dfa0]">
                    1 / 3 Pips · 30% Tax
                  </div>
                  <p className="mt-1.5 text-[#bfb095]">
                    Initial diplomatic foothold. Province collects 30% of its Gold Coin yield.
                  </p>
                </div>
                <div className="rounded border border-[#c99e3c]/25 bg-[#17120e] p-3.5">
                  <div className="font-display text-sm font-bold text-[#f6dfa0]">
                    2 / 3 Pips · 100% Control
                  </div>
                  <p className="mt-1.5 text-[#bfb095]">
                    Full control &amp; 100% tax yield. Unlocks port supply and stela construction.
                  </p>
                </div>
                <div className="rounded border border-[#c99e3c]/25 bg-[#17120e] p-3.5">
                  <div className="font-display text-sm font-bold text-[#89d6a3]">
                    3 / 3 Pips · Fortified Core
                  </div>
                  <p className="mt-1.5 text-[#bfb095]">
                    Upgrades the province permanently into an entrenched Core Territory that anchors
                    Supply Lines.
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#f3d893]">
                  The 4 Pillars of Imperial Favor &amp; Jealousy Decay
                </h3>
                <p className="mt-1 text-xs text-[#c7b799]">
                  Repeating the exact same Favor action two turns in a row yields{' '}
                  <strong className="text-[#f29589]">50% less Favor</strong>. At{' '}
                  <strong>75+ Favor</strong>, Royal Jealousy drains{' '}
                  <strong className="text-[#f29589]">-3 Favor/turn</strong> until you hit 100 or
                  drop below 75.
                </p>

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded border border-[#c99e3c]/30 bg-[#17120e] p-3.5">
                    <div className="font-display text-sm font-bold text-[#f6e0a8]">
                      1. Erect Monolithic Stelae
                    </div>
                    <p className="mt-1 text-[#bfb095]">
                      Costs <strong>120G</strong> (<strong>60G</strong> Keeper), takes{' '}
                      <strong>2 turns</strong> to build, grants <strong>+12 Favor</strong> on
                      completion plus <strong>+2 Favor/turn</strong> while held (rivals steal the
                      passive Favor if captured).
                    </p>
                  </div>

                  <div className="rounded border border-[#c99e3c]/30 bg-[#17120e] p-3.5">
                    <div className="font-display text-sm font-bold text-[#f6e0a8]">
                      2. Royal Tribute Caravans
                    </div>
                    <p className="mt-1 text-[#bfb095]">
                      Costs <strong>100 Gold</strong> for <strong>+15 Favor</strong>. Each repeat
                      permanently increases cost by <strong>+30G</strong> unless you own a Red Sea
                      Port.
                    </p>
                  </div>

                  <div className="rounded border border-[#c99e3c]/30 bg-[#17120e] p-3.5">
                    <div className="font-display text-sm font-bold text-[#f6e0a8]">
                      3. Grand Triumphs (War Spoils)
                    </div>
                    <p className="mt-1 text-[#bfb095]">
                      Winning battles drops a <strong>War Trophy token</strong>. Parading it at
                      Court grants <strong>+18 Favor</strong> and strips <strong>-10 Favor</strong>{' '}
                      from the defeated Minister.
                    </p>
                  </div>

                  <div className="rounded border border-[#c99e3c]/30 bg-[#17120e] p-3.5">
                    <div className="font-display text-sm font-bold text-[#f6e0a8]">
                      4. The Mad Negus&apos;s Obsessions
                    </div>
                    <p className="mt-1 text-[#bfb095]">
                      Every 3 months, a dynamic quest appears on the HUD. Completing it grants{' '}
                      <strong>+25 Favor</strong> and a bonus <strong>Royal Relic Card</strong>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#c99e3c]/20 pt-3 text-xs text-[#c7b799]">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-[#f3d893]">
                  <Coins className="h-4 w-4 text-[#e2b94c]" />
                  <span>10 Mad Negus Decrees &amp; Court Card Fan</span>
                </div>
                <p className="mt-1 leading-relaxed">
                  Each month announces one of 10 Imperial Decrees (such as <em>Red Sea Embargo</em>,{' '}
                  <em>Monument Mania</em>, <em>Royal Paranoia</em>, <em>Call to Crusade</em>, or{' '}
                  <em>Negus&apos;s Whim</em>). You hold up to 5 Court Cards (draw 1/turn, max 1
                  played/turn) to bribe gates, sow dissent, dispatch spies, or summon mercenaries.
                </p>
              </div>
            </div>
          )}

          {tab === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded border border-[#c99e3c]/30 bg-[#17120e] p-3.5">
                  <div className="flex items-center gap-2 font-display text-sm font-bold text-[#f3d893]">
                    <AlertTriangle className="h-4 w-4 text-[#e0564a]" />
                    <span>Supply Lines, Fog of War &amp; Attrition</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[#c7b799]">
                    Armies more than <strong>2 provinces away</strong> from a friendly Core or
                    controlled Port suffer <strong>-1 Troop/turn Supply Attrition</strong>. Exact
                    troops, rosters, and fortifications are visible only in owned or directly
                    adjacent provinces (plus Spy-revealed territories).
                  </p>
                </div>

                <div className="rounded border border-[#c99e3c]/30 bg-[#17120e] p-3.5">
                  <div className="flex items-center gap-2 font-display text-sm font-bold text-[#f3d893]">
                    <Shield className="h-4 w-4 text-[#d4af37]" />
                    <span>Multi-Turn Sieges &amp; Battle Bridge</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[#c7b799]">
                    Walled cities (Aksum, Adulis, Zafar, Sana&apos;a, Meroe) start at{' '}
                    <strong>Fortification Level 2</strong>, requiring a 2-turn Siege (-1/turn) or
                    immediate assault. Combat opens the <strong>BATTLE CLASH</strong> modal with
                    1-Click Copy Battle JSON for your external Tactical Engine.
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-[#f3d893] mb-2">
                  The 4 Rival Ministers
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {MINISTER_ORDER.map((mId) => {
                    const m = MINISTERS[mId];
                    return (
                      <div
                        key={m.id}
                        className="flex items-start gap-2.5 rounded border border-[#c99e3c]/25 bg-[#17120e] p-2.5 text-xs"
                      >
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d4af37]"
                          style={{
                            background: `radial-gradient(circle at 30% 30%, ${m.colorPrimary}, ${m.colorDark})`,
                          }}
                        >
                          <MinisterIconSvg icon={m.icon} className="h-4 w-4 text-[#f8df8c]" />
                        </div>
                        <div>
                          <div className="font-display font-bold text-[#f6e0a8]">
                            {m.name} ({m.factionColorName})
                          </div>
                          <div className="text-[11px] font-semibold text-[#e6c15c]">
                            {m.bonusLabel}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#b4a487]">{m.bonusDetail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#c99e3c]/25 bg-[#17110d] px-6 py-3.5">
          <button
            type="button"
            onClick={() => setTab((t) => Math.max(0, t - 1))}
            disabled={tab === 0}
            className="flex items-center gap-1.5 rounded border border-[#755a27] bg-[#1f1712] px-3.5 py-1.5 font-display text-xs font-semibold text-[#e6d2a6] hover:border-[#d4af37] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <div className="font-display text-xs text-[#a9987a]">
            Tab {tab + 1} of {TABS.length}
          </div>

          {tab < TABS.length - 1 ? (
            <button
              type="button"
              onClick={() => setTab((t) => Math.min(TABS.length - 1, t + 1))}
              className="brass-button flex items-center gap-1.5 rounded px-4 py-1.5 font-display text-xs font-bold uppercase cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="brass-button rounded px-5 py-1.5 font-display text-xs font-bold uppercase cursor-pointer"
            >
              Close Codex
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
