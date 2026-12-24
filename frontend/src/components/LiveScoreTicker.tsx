import { Link } from 'react-router-dom';
import { Marquee } from '@/components/magicui/marquee';
import { NumberTicker } from '@/components/magicui/number-ticker';
import { useApp } from '@/contexts/AppContext';
import type { MatchListItem } from '@/types/cricket';

export function LiveScoreTicker({ matches }: { matches: MatchListItem[] }) {
  const { silentMode } = useApp();
  const liveMatches = matches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
  if (liveMatches.length === 0) return null;

  return (
    <div className="relative border-b border-white/10 bg-[#0d1424]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center">
        <div className="z-10 flex shrink-0 items-center gap-2 border-r border-white/10 bg-[#0d1424] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#B8F55B]">
          <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          Live Feed
        </div>
        <Marquee pauseOnHover className="py-1.5 [--duration:26s]">
          {liveMatches.map((m) => {
            const latest = m.inningsSummary[m.inningsSummary.length - 1];
            const runs = latest?.runs ?? 0;
            const wickets = latest?.wickets ?? 0;
            return (
              <Link
                key={m.id}
                to={`/match/${m.id}`}
                className="flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-xs transition hover:border-[#B8F55B]/40 hover:bg-white/[0.08]"
              >
                <span className="rounded-full bg-[#e5182f] px-1.5 py-0.5 text-[10px] font-bold text-white">LIVE</span>
                <span className="font-semibold text-white">
                  {m.teamAShort} vs {m.teamBShort}
                </span>
                <span className="font-score text-sm font-bold text-[#B8F55B] tabular-nums">
                  {silentMode ? (
                    `${runs}/${wickets}`
                  ) : (
                    <>
                      <NumberTicker value={runs} className="text-[#B8F55B]" />/{wickets}
                    </>
                  )}
                </span>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  {latest ? `${latest.overs} ov` : m.venue.split(',')[0]}
                </span>
              </Link>
            );
          })}
        </Marquee>
      </div>
    </div>
  );
}
