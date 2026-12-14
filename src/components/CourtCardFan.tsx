import React from 'react';
import { CourtCardInstance, CourtCardType, MAX_HAND_SIZE } from '../game/data';

interface CourtCardFanProps {
  hand: CourtCardInstance[];
  gold: number;
  currentAct: 1 | 2 | 3;
  playedCardThisTurn: boolean;
  targetingCardUid: string | null;
  tutorialHighlightHand?: boolean;
  onPlayCard: (card: CourtCardInstance) => void;
  onCancelTargeting: () => void;
}

const CourtCardArt: React.FC<{ type: CourtCardType }> = ({ type }) => {
  switch (type) {
    case 'BRIBE_GATEKEEPER':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <defs>
            <linearGradient id="bgGate" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1b2638" />
              <stop offset="100%" stopColor="#2f2319" />
            </linearGradient>
          </defs>
          <rect width="112" height="48" fill="url(#bgGate)" />
          {/* Stone walls & cracked fortress arch */}
          <path d="M8 48 L8 14 L24 14 L24 20 L34 20 L34 10 L78 10 L78 20 L88 20 L88 14 L104 14 L104 48 Z" fill="#6f6250" stroke="#22170e" strokeWidth="1.5" />
          <path d="M41 48 L41 26 A15 15 0 0 1 71 26 L71 48 Z" fill="#17120e" stroke="#36281a" strokeWidth="1.4" />
          {/* Iron portcullis */}
          <path d="M47 22 V42 M56 18 V42 M65 22 V42 M42 30 H70 M42 38 H70" stroke="#8a96a6" strokeWidth="1.4" />
          {/* Crack & gleaming gold coins */}
          <path d="M35 12 L42 20 L37 26" fill="none" stroke="#18100a" strokeWidth="1.6" />
          <circle cx="48" cy="43" r="4" fill="#f3ce64" stroke="#5b3e09" strokeWidth="1" />
          <circle cx="56" cy="44" r="4.2" fill="#e6b742" stroke="#5b3e09" strokeWidth="1" />
          <circle cx="64" cy="42.5" r="3.8" fill="#f7da7d" stroke="#5b3e09" strokeWidth="1" />
        </svg>
      );

    case 'DEBASE_COINAGE':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <defs>
            <linearGradient id="bgCoin" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2c1d12" />
              <stop offset="100%" stopColor="#141920" />
            </linearGradient>
          </defs>
          <rect width="112" height="48" fill="url(#bgCoin)" />
          {/* Crucible glow */}
          <ellipse cx="56" cy="42" rx="34" ry="6" fill="#d97724" opacity="0.35" />
          {/* Melting Aksumite Gold Coin */}
          <path
            d="M42 20 A14 14 0 1 1 70 20 C70 28 65 29 65 37 C65 40 61 40 61 34 C61 30 57 32 56 41 C55 44 51 43 51 35 C51 29 42 29 42 20 Z"
            fill="#f2cb5c"
            stroke="#593a07"
            strokeWidth="1.4"
          />
          <circle cx="56" cy="19" r="8" fill="none" stroke="#a67414" strokeWidth="1.2" />
          <path d="M56 13 L59 19 L56 25 L53 19 Z" fill="#9c6a10" />
          <circle cx="45" cy="40" r="2.2" fill="#f7da7a" />
          <circle cx="68" cy="41" r="1.8" fill="#e8b842" />
        </svg>
      );

    case 'PLAUSIBLE_DENIABILITY':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <rect width="112" height="48" fill="#171422" />
          {/* Crimson silk drapes */}
          <path d="M0 0 Q18 22 10 48 H0 Z" fill="#6b1d28" />
          <path d="M112 0 Q94 22 102 48 H112 Z" fill="#6b1d28" />
          {/* Hooded silhouette & crescent dagger */}
          <path d="M40 48 C40 31 46 22 56 15 C66 22 72 31 72 48 Z" fill="#0d0f14" stroke="#454c5a" strokeWidth="1" />
          <circle cx="56" cy="21" r="6" fill="#1e222b" />
          <path d="M74 16 L88 30 L85 33 L71 19 Z" fill="#d8e2ee" stroke="#363d4a" strokeWidth="0.9" />
          <path d="M69 15 L77 23" stroke="#d4af37" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'SOW_DISSENT':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <rect width="112" height="48" fill="#211819" />
          {/* Tilted merchant balance scales */}
          <line x1="56" y1="8" x2="56" y2="42" stroke="#c8a252" strokeWidth="2.2" />
          <line x1="44" y1="42" x2="68" y2="42" stroke="#c8a252" strokeWidth="2.2" />
          <line x1="28" y1="18" x2="84" y2="11" stroke="#ebd074" strokeWidth="2" />
          <path d="M28 18 L21 31 H35 Z" fill="none" stroke="#b38c3e" strokeWidth="1.2" />
          <path d="M20 31 Q28 38 36 31 Z" fill="#c8a252" />
          <path d="M84 11 L77 25 H91 Z" fill="none" stroke="#b38c3e" strokeWidth="1.2" />
          <path d="M76 25 Q84 32 92 25 Z" fill="#c8a252" />
          {/* Whispering rival silhouettes */}
          <circle cx="16" cy="39" r="5" fill="#12141a" />
          <circle cx="96" cy="39" r="5" fill="#12141a" />
        </svg>
      );

    case 'FORCED_DESERT_MARCH':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <defs>
            <linearGradient id="bgSun" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9e4d23" />
              <stop offset="100%" stopColor="#d99a4a" />
            </linearGradient>
          </defs>
          <rect width="112" height="48" fill="url(#bgSun)" />
          <circle cx="84" cy="14" r="9" fill="#ffe188" opacity="0.9" />
          {/* Sweeping golden dunes */}
          <path d="M0 36 Q34 22 68 34 T112 31 V48 H0 Z" fill="#b87631" />
          <path d="M0 42 Q44 30 82 40 T112 39 V48 H0 Z" fill="#7d4a1b" />
          {/* Marching spear column silhouettes */}
          {[22, 34, 46, 58].map((x, idx) => (
            <g key={x} stroke="#1c1108" strokeWidth="1.5" strokeLinecap="round">
              <line x1={x} y1={35 - (idx % 2)} x2={x + 4} y2={16 - (idx % 2)} />
              <circle cx={x - 1} cy={31 - (idx % 2)} r="2.2" fill="#1c1108" />
            </g>
          ))}
        </svg>
      );

    case 'SABAEAN_MERCENARIES':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <rect width="112" height="48" fill="#1d242d" />
          <path d="M0 38 L112 30 V48 H0 Z" fill="#5e4526" />
          {/* Twin Sabaean recurve bows & arrows */}
          <path d="M34 8 Q20 24 34 40" fill="none" stroke="#e4bc5a" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="34" y1="8" x2="34" y2="40" stroke="#cbb894" strokeWidth="0.9" />
          <line x1="22" y1="24" x2="54" y2="24" stroke="#f5dfa0" strokeWidth="1.6" />
          <polygon points="56,24 50,21 50,27" fill="#f5dfa0" />
          <path d="M78 8 Q92 24 78 40" fill="none" stroke="#e4bc5a" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="78" y1="8" x2="78" y2="40" stroke="#cbb894" strokeWidth="0.9" />
          <line x1="90" y1="24" x2="58" y2="24" stroke="#f5dfa0" strokeWidth="1.6" />
          <polygon points="56,24 62,21 62,27" fill="#f5dfa0" />
        </svg>
      );

    case 'SPY_NETWORK':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <rect width="112" height="48" fill="#101c28" />
          {/* Bazaar archway & lantern glow */}
          <path d="M10 48 V12 H36 V48 M76 48 V12 H102 V48" fill="#1e2a38" />
          <circle cx="84" cy="18" r="10" fill="#f2b84b" opacity="0.22" />
          <rect x="81" y="14" width="6" height="8" rx="1" fill="#ffd978" stroke="#5e410d" strokeWidth="1" />
          {/* Shadowy spy + watchful golden eye */}
          <path d="M28 48 C30 32 37 24 44 21 C51 24 56 32 58 48 Z" fill="#090d14" />
          <path d="M40 16 Q56 7 72 16 Q56 25 40 16 Z" fill="#172b3b" stroke="#e5c158" strokeWidth="1.4" />
          <circle cx="56" cy="16" r="4" fill="#f3ce64" />
          <circle cx="56" cy="16" r="1.7" fill="#101822" />
        </svg>
      );

    case 'RELIC_CROWN_EZANA':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <rect width="112" height="48" fill="#27190e" />
          <circle cx="56" cy="24" r="20" fill="#f2c85b" opacity="0.2" />
          {/* Aksumite Imperial Gold Crown */}
          <path
            d="M32 36 L27 16 L43 24 L56 10 L69 24 L85 16 L80 36 Z"
            fill="#f2cc5d"
            stroke="#5b3b07"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="31" y="34" width="50" height="5" rx="1" fill="#c8952c" stroke="#5b3b07" strokeWidth="1.2" />
          <circle cx="56" cy="24" r="3" fill="#b8242e" />
          <circle cx="43" cy="29" r="2.2" fill="#236ea8" />
          <circle cx="69" cy="29" r="2.2" fill="#236ea8" />
        </svg>
      );

    case 'RELIC_WAR_HORN':
      return (
        <svg viewBox="0 0 112 48" className="h-11 w-full rounded-sm" aria-hidden="true">
          <rect width="112" height="48" fill="#241914" />
          <path d="M0 36 Q56 28 112 38 V48 H0 Z" fill="#4f3723" />
          {/* Charging Armored War Elephant & Brass Horn */}
          <ellipse cx="48" cy="27" rx="18" ry="12" fill="#636873" stroke="#1b1e24" strokeWidth="1.4" />
          <circle cx="64" cy="22" r="9" fill="#707682" stroke="#1b1e24" strokeWidth="1.4" />
          {/* Howdah tower */}
          <rect x="38" y="10" width="16" height="9" rx="1" fill="#a8262e" stroke="#f0cd6c" strokeWidth="1.2" />
          {/* Ivory tusks & trunk */}
          <path d="M70 25 Q79 27 77 35" fill="none" stroke="#636873" strokeWidth="4" strokeLinecap="round" />
          <path d="M69 27 Q81 26 84 19" fill="none" stroke="#f7eed3" strokeWidth="2.3" strokeLinecap="round" />
          {/* Brass war horn */}
          <path d="M84 15 Q95 22 99 10 L103 16 Q93 26 84 15 Z" fill="#f0c858" stroke="#4d3408" strokeWidth="1" />
        </svg>
      );
  }
};

export const CourtCardFan: React.FC<CourtCardFanProps> = ({
  hand,
  gold,
  currentAct,
  playedCardThisTurn,
  targetingCardUid,
  tutorialHighlightHand = false,
  onPlayCard,
  onCancelTargeting,
}) => {
  const count = hand.length;
  const keepRaised = Boolean(targetingCardUid) || tutorialHighlightHand;

  return (
    <div
      className={`pointer-events-none fixed bottom-0 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center pb-1.5 tucked-card-tray ${
        keepRaised ? 'is-targeting' : ''
      }`}
    >
      {targetingCardUid && (
        <div className="pointer-events-auto mb-2 flex items-center gap-3 rounded border-[1.5px] border-[#c8a252] bg-[#141920]/96 px-4 py-1 text-xs text-[#f8e3aa] shadow-xl">
          <span>Select a valid province on the map to play this Court Card</span>
          <button
            type="button"
            onClick={onCancelTargeting}
            className="rounded border border-[#8e6f30] bg-[#1d222b] px-2 py-0.5 font-display text-[10px] font-bold uppercase text-[#f5dfb0] hover:border-[#e6be58] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      <div className="pointer-events-auto mb-1 rounded-t border-[1.5px] border-b-0 border-[#c8a252]/75 bg-[#141920]/96 px-3.5 py-0.5 font-display text-[10px] font-semibold tracking-wider text-[#e8ce8a] shadow">
        Court Hand {count}/{MAX_HAND_SIZE} · {playedCardThisTurn ? '1/1 Played' : 'Hover to Draw & Play'}
      </div>

      <div
        className={`pointer-events-auto flex items-end justify-center rounded-t px-2 pt-1 ${
          tutorialHighlightHand ? 'tutorial-ring' : ''
        }`}
      >
        {hand.map((card, idx) => {
          const mid = (count - 1) / 2;
          const offset = idx - mid;
          const angle = offset * 3.8;
          const liftY = Math.abs(offset) * 3;

          const canAfford = gold >= card.costGold;
          const actRestricted =
            card.type === 'PLAUSIBLE_DENIABILITY' && currentAct !== 1;
          const isTargeting = targetingCardUid === card.uid;
          const disabled = (!canAfford || actRestricted || playedCardThisTurn) && !isTargeting;

          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => !disabled && onPlayCard(card)}
              disabled={disabled}
              style={{
                transform: `translateY(${isTargeting ? -18 : liftY}px) rotate(${
                  isTargeting ? 0 : angle
                }deg)`,
                marginLeft: idx === 0 ? 0 : '-14px',
                zIndex: isTargeting ? 45 : 10 + idx,
              }}
              className={`court-card-fan-item relative flex h-44 w-31 flex-col justify-between rounded-md border-[1.5px] p-1.5 text-left shadow-[0_14px_30px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,235,175,0.16)] ${
                isTargeting
                  ? 'border-[#ffe284] bg-gradient-to-b from-[#232a36] to-[#141920] ring-2 ring-[#e6be58]/70'
                  : card.isRelic
                    ? disabled
                      ? 'border-[#7c612b]/50 bg-gradient-to-b from-[#292212]/92 to-[#161108]/95 opacity-60 cursor-not-allowed'
                      : 'border-[#f4d474] bg-gradient-to-b from-[#332711] to-[#191308] hover:border-[#fff0a8] cursor-pointer'
                    : disabled
                      ? 'border-[#444a55]/70 bg-gradient-to-b from-[#1a1f28]/92 to-[#141920]/96 opacity-60 cursor-not-allowed'
                      : 'border-[#c8a252] bg-gradient-to-b from-[#1d242f] to-[#141920] hover:border-[#f8dc7c] cursor-pointer'
              }`}
            >
              <div>
                {/* Header Cost Bar */}
                <div className="mb-1 flex items-center justify-between gap-1 px-0.5">
                  <span className="truncate font-display text-[9.5px] font-bold tracking-tight text-[#f7e4b2]">
                    {card.title}
                  </span>
                  <span className="shrink-0 font-display text-[9.5px] font-bold tabular-nums text-[#f2d27a]">
                    {card.costGold > 0 ? `${card.costGold}G` : card.isRelic ? 'RELIC' : 'FREE'}
                  </span>
                </div>

                {/* Stylized SVG Card Artwork Window */}
                <div className="overflow-hidden rounded-sm border border-[#c8a252]/55 bg-[#0e1218] shadow-inner">
                  <CourtCardArt type={card.type} />
                </div>

                <p className="mt-1.5 px-0.5 text-[9.5px] leading-snug text-[#dcd0b6]">
                  {card.summary}
                </p>
              </div>

              <div className="border-t border-[#c8a252]/25 px-0.5 pt-1 text-[8.5px] leading-tight text-[#e5a496]">
                {playedCardThisTurn
                  ? '1 card/turn used'
                  : actRestricted
                    ? 'Act I only'
                    : card.tradeoff}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
