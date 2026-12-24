import { useState } from 'react';
import type { MatchCategory } from '@/types/cricket';

function TeamCrestImg({
  src,
  short,
  alt,
  className,
}: {
  src: string;
  short: string;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        aria-label={alt}
        className={`${className} flex items-center justify-center font-score text-xs font-extrabold text-[#B8F55B]`}
      >
        {short.slice(0, 3)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function MatchIdentityHeader({
  category,
  leagueBadge,
  teamAName,
  teamAShort,
  teamALogo,
  teamBName,
  teamBShort,
  teamBLogo,
  compact = false,
}: {
  category?: MatchCategory | string;
  leagueBadge?: string;
  teamAName: string;
  teamAShort: string;
  teamALogo: string;
  teamBName: string;
  teamBShort: string;
  teamBLogo: string;
  compact?: boolean;
}) {
  const cat = (category ?? 'INTERNATIONAL').toUpperCase();
  const badge = (leagueBadge ?? 'INTL').toUpperCase();

  if (cat === 'LEAGUE') {
    const leagueLogo = badge === 'IPL' ? '/crests/league-ipl.svg' : '/crests/league-ranji.svg';
    return (
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        <div className="flex items-center gap-2">
          <TeamCrestImg
            src={teamALogo}
            short={teamAShort}
            alt={teamAName}
            className={`${compact ? 'h-9 w-9' : 'h-12 w-12'} rounded-2xl border border-white/15 bg-[#090D12] p-1.5 shadow-lg`}
          />
          <span className="font-display text-sm sm:text-base font-bold">{compact ? teamAShort : teamAName}</span>
        </div>

        <div className="relative flex flex-col items-center">
          <div className="absolute -inset-2 rounded-full bg-purple-500/25 blur-md" />
          <TeamCrestImg
            src={leagueLogo}
            short={badge}
            alt={`${badge} League`}
            className={`relative ${compact ? 'h-8 w-8' : 'h-11 w-11'} rounded-xl border border-[#FFB547]/60 shadow-[0_0_20px_rgba(255,181,71,0.4)]`}
          />
          <span className="mt-1 rounded-full border border-purple-400/40 bg-[#8b3dff]/25 px-2 py-0.5 font-mono text-[9px] font-bold text-[#FFB547]">
            {badge} LEAGUE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-display text-sm sm:text-base font-bold">{compact ? teamBShort : teamBName}</span>
          <TeamCrestImg
            src={teamBLogo}
            short={teamBShort}
            alt={teamBName}
            className={`${compact ? 'h-9 w-9' : 'h-12 w-12'} rounded-2xl border border-white/15 bg-[#090D12] p-1.5 shadow-lg`}
          />
        </div>
      </div>
    );
  }

  if (cat === 'DOMESTIC') {
    return (
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        <div className="flex items-center gap-2">
          <TeamCrestImg
            src={teamALogo}
            short={teamAShort}
            alt={teamAName}
            className={`${compact ? 'h-9 w-9' : 'h-12 w-12'} rounded-2xl border border-emerald-400/30 bg-[#090D12] p-1.5`}
          />
          <span className="font-display text-sm sm:text-base font-bold">{compact ? teamAShort : teamAName}</span>
        </div>

        <div className="relative flex flex-col items-center">
          <TeamCrestImg
            src="/crests/league-ranji.svg"
            short={badge}
            alt="Domestic Trophy"
            className={`${compact ? 'h-8 w-8' : 'h-10 w-10'} rounded-xl border border-emerald-400/50 shadow-[0_0_16px_rgba(52,211,153,0.35)]`}
          />
          <span className="mt-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
            {badge} DOMESTIC
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-display text-sm sm:text-base font-bold">{compact ? teamBShort : teamBName}</span>
          <TeamCrestImg
            src={teamBLogo}
            short={teamBShort}
            alt={teamBName}
            className={`${compact ? 'h-9 w-9' : 'h-12 w-12'} rounded-2xl border border-emerald-400/30 bg-[#090D12] p-1.5`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-4 sm:gap-6">
      <div className="flex items-center gap-2.5">
        <div className="relative">
          <div className="absolute -inset-1.5 rounded-full bg-[#00e5ff]/25 blur-sm" />
          <TeamCrestImg
            src={teamALogo}
            short={teamAShort}
            alt={`${teamAName} National Emblem`}
            className={`relative ${compact ? 'h-10 w-10' : 'h-14 w-14'} rounded-full border-2 border-[#7de2ff]/60 bg-[#090D12] p-1.5 shadow-[0_0_22px_rgba(0,229,255,0.35)]`}
          />
        </div>
        <div className="text-left">
          <div className="font-display text-sm sm:text-lg font-bold">{compact ? teamAShort : teamAName}</div>
          <div className="font-mono text-[9px] uppercase tracking-wider text-[#7de2ff]">National Emblem</div>
        </div>
      </div>

      <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-score text-sm font-bold text-[#FFB547]">
        VS
      </span>

      <div className="flex items-center gap-2.5">
        <div className="text-right">
          <div className="font-display text-sm sm:text-lg font-bold">{compact ? teamBShort : teamBName}</div>
          <div className="font-mono text-[9px] uppercase tracking-wider text-[#FFB547]">National Emblem</div>
        </div>
        <div className="relative">
          <div className="absolute -inset-1.5 rounded-full bg-[#FFB547]/25 blur-sm" />
          <TeamCrestImg
            src={teamBLogo}
            short={teamBShort}
            alt={`${teamBName} National Emblem`}
            className={`relative ${compact ? 'h-10 w-10' : 'h-14 w-14'} rounded-full border-2 border-[#FFB547]/60 bg-[#090D12] p-1.5 shadow-[0_0_22px_rgba(255,181,71,0.35)]`}
          />
        </div>
      </div>
    </div>
  );
}
