import React from 'react';
import {
  Volume2,
  VolumeX,
  Sun,
  CloudRain,
  Wind,
  Coins,
  Crown,
  ChevronRight,
  BookOpen,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import {
  ActInfo,
  DECREES,
  DecreeId,
  MINISTERS,
  MinisterId,
  NegusObsessionDef,
  SeasonName,
} from '../game/data';
import { MinisterIconSvg } from './MinisterIconSvg';

interface TopHudProps {
  month: number;
  maxMonths: number;
  actInfo: ActInfo;
  season: SeasonName;
  gold: number;
  favor: number;
  activeDecree: DecreeId;
  debasementTurnsLeft: number;
  obsession: NegusObsessionDef;
  obsessionProgress: { current: number; target: number; complete: boolean };
  obsessionClaimed: boolean;
  playerMinisterId: MinisterId;
  muted: boolean;
  tutorialHighlightEndMonth?: boolean;
  onToggleMute: () => void;
  onEndMonth: () => void;
  onOpenMenuRules: () => void;
  onViewDecree: () => void;
  onClaimObsession: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  month,
  maxMonths,
  actInfo,
  season,
  gold,
  favor,
  activeDecree,
  debasementTurnsLeft,
  obsession,
  obsessionProgress,
  obsessionClaimed,
  playerMinisterId,
  muted,
  tutorialHighlightEndMonth = false,
  onToggleMute,
  onEndMonth,
  onOpenMenuRules,
  onViewDecree,
  onClaimObsession,
}) => {
  const minister = MINISTERS[playerMinisterId];
  const decree = DECREES[activeDecree];
  const SeasonIcon =
    season === 'Dry Season' ? Sun : season === 'Monsoon Rains' ? CloudRain : Wind;

  const actColor =
    actInfo.act === 1
      ? 'text-[#9bd4e3]'
      : actInfo.act === 2
        ? 'text-[#f4d474]'
        : 'text-[#f08b7d]';

  return (
    <header className="editorial-hud relative z-20 flex h-12 w-full items-center justify-between gap-2.5 px-3.5 select-none">
      {/* Brand & Active Minister */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#c5a059]"
          style={{
            background: `radial-gradient(circle at 30% 30%, ${minister.colorPrimary}, ${minister.colorDark})`,
          }}
        >
          <MinisterIconSvg icon={minister.icon} className="h-3.5 w-3.5 text-[#f7dc88]" />
        </div>
        <span className="font-display text-xs md:text-sm font-bold tracking-wide text-[#f4dfaa] whitespace-nowrap">
          Throne of Aksum
        </span>
      </div>

      {/* Editorial Status Strip: Month & Act | Season | Gold | Favor (0/100) | Current Obsession */}
      <div className="flex items-center gap-2.5 lg:gap-3 text-xs whitespace-nowrap overflow-x-auto">
        <div className="flex items-center gap-1.5" title={actInfo.subtitle}>
          <span className="font-display font-bold tabular-nums text-[#f7e7c0]">
            M{month}/{maxMonths}
          </span>
          <span className="text-[#454c57]" aria-hidden="true">
            ·
          </span>
          <span className={`font-display font-bold ${actColor}`}>
            {actInfo.roman}
          </span>
        </div>

        <span className="text-[#363d47] hidden md:inline" aria-hidden="true">
          |
        </span>

        <div className="hidden md:flex items-center gap-1 text-[#d7c6a2]">
          <SeasonIcon className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
          <span className="font-medium">{season}</span>
        </div>

        <span className="text-[#363d47]" aria-hidden="true">
          |
        </span>

        <div
          className="flex items-center gap-1"
          title={
            debasementTurnsLeft > 0
              ? `Gold Treasury (-20% tax debuff for ${debasementTurnsLeft} turns)`
              : 'Gold Treasury'
          }
        >
          <Coins className="h-3.5 w-3.5 text-[#e2b94c]" aria-hidden="true" />
          <span className="font-display font-bold tabular-nums text-[#f8db81]">
            {gold}G
          </span>
        </div>

        <span className="text-[#363d47]" aria-hidden="true">
          |
        </span>

        <div
          className="flex items-center gap-1"
          title={
            favor >= 75
              ? 'Imperial Favor (Royal Jealousy drains -3/turn at 75+ until 100)'
              : 'Imperial Favor'
          }
        >
          <Crown className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
          <span
            className={`font-display font-bold tabular-nums ${
              favor >= 75 ? 'text-[#f8b288]' : 'text-[#f5e6c4]'
            }`}
          >
            Favor {favor}/100
          </span>
        </div>

        <span className="text-[#363d47] hidden xl:inline" aria-hidden="true">
          |
        </span>

        <button
          type="button"
          onClick={obsessionProgress.complete && !obsessionClaimed ? onClaimObsession : undefined}
          title={`${obsession.title}: ${obsession.description} (+${obsession.rewardFavor} Favor + Royal Relic)`}
          className={`hidden xl:flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
            obsessionClaimed
              ? 'border-[#45634d] bg-[#142218] text-[#9ed9b1] cursor-default'
              : obsessionProgress.complete
                ? 'border-[#f4d474] bg-[#362912] text-[#ffe89c] hover:brightness-110 cursor-pointer'
                : 'border-[#4a515c] bg-[#181d25] text-[#dfd1b2] cursor-default'
          }`}
        >
          <Sparkles className="h-3 w-3 text-[#c5a059]" aria-hidden="true" />
          <span className="max-w-36 truncate">{obsession.title}</span>
          <span className="font-display text-[10px] font-bold tabular-nums text-[#f5dda1]">
            {obsessionClaimed
              ? 'Done'
              : obsessionProgress.complete
                ? 'Claim!'
                : `${obsessionProgress.current}/${obsessionProgress.target}`}
          </span>
        </button>

        <button
          type="button"
          onClick={onViewDecree}
          title={decree.effectText}
          className="hidden lg:flex items-center gap-1 rounded border border-[#6e4b3a] bg-[#241614] px-2 py-0.5 text-[11px] font-medium text-[#ffcfb8] hover:border-[#c5a059] cursor-pointer"
        >
          <ScrollText className="h-3 w-3 text-[#c5a059]" aria-hidden="true" />
          <span>{decree.title}</span>
        </button>
      </div>

      {/* End Month | Menu / Rules | Mute */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onEndMonth}
          className={`brass-button flex items-center gap-1 rounded px-3 py-1 font-display text-xs font-bold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer ${
            tutorialHighlightEndMonth ? 'tutorial-ring' : ''
          }`}
        >
          <span>End Month</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenMenuRules}
          className="flex items-center gap-1.5 rounded border border-[#7c612b] bg-[#181d24] px-2.5 py-1 font-display text-xs font-semibold text-[#ebd7ab] hover:border-[#c5a059] hover:text-[#fff2cc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#c5a059]" aria-hidden="true" />
          <span className="hidden sm:inline">Menu / Rules</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute tabletop sounds' : 'Mute tabletop sounds'}
          className="flex h-7 w-7 items-center justify-center rounded border border-[#4a505a] bg-[#181d24] text-[#cbb386] hover:border-[#c5a059] hover:text-[#f7e3ab] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      </div>
    </header>
  );
};
