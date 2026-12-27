import { Link } from 'react-router-dom';
import { Calendar, Radio } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { NumberTicker } from '@/components/magicui/number-ticker';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import type { MatchListItem } from '@/types/cricket';

function buildCurrentWeekDays() {
  const shortDays = ['S', 'M', 'T', 'W', 'Th', 'F', 'St'];
  const today = new Date();
  return Array.from({ length: 7 }, (_, idx) => {
    const offset = idx - 3;
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    return {
      day: shortDays[d.getDay()],
      date: String(d.getDate()),
      active: offset === 0,
      key: d.toISOString().slice(0, 10),
    };
  });
}

export function MatchScheduleStrip({ match }: { match?: MatchListItem }) {
  const weekDays = buildCurrentWeekDays();
  const inn = match?.inningsSummary?.[match.inningsSummary.length - 1];
  const scoreDisplay = inn ? `${inn.runs}/${inn.wickets}` : '0/0';
  const oversDisplay = inn ? `${inn.overs} overs` : '0.0 overs';
  const isLive = match?.status === 'LIVE' || match?.status === 'INNINGS_BREAK';
  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <TiltGlassCard className="overflow-hidden rounded-3xl bg-[#151F29]/75 shadow-2xl">
      {/* Top glassmorphic calendar bar */}
      <div className="bg-gradient-to-br from-[#1d2d3d]/90 via-[#151F29]/90 to-[#0e151d] p-5 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#B8F55B]">Match Schedule</p>
            <h3 className="font-display text-2xl font-bold text-[#F5F7FA]">Matchday Week</h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#090D12]/60 px-3 py-1 text-xs text-[#F5F7FA]">
            <Calendar className="h-3.5 w-3.5 text-[#B8F55B]" />
            {monthLabel}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1 text-center">
          {weekDays.map((d) => (
            <div
              key={d.key}
              className={`flex flex-col items-center justify-center rounded-full py-2 text-xs transition ${
                d.active
                  ? 'bg-[#B8F55B] text-[#090D12] font-bold shadow-[0_0_20px_rgba(184,245,91,0.35)]'
                  : 'text-[#94A3B8]'
              }`}
            >
              <span>{d.day}</span>
              <span className="mt-0.5 text-sm font-semibold">{d.date}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom crisp contrast live score block */}
      <Link
        to={match ? `/match/${match.id}` : '/match'}
        className="flex items-center justify-between gap-3 bg-[#F5F7FA] px-5 py-4 text-[#090D12] transition hover:bg-white"
      >
        <div className="flex min-w-[68px] flex-col items-center gap-1">
          <img
            src={match?.teamALogo ?? '/crests/ind.svg'}
            alt={match?.teamAName ?? 'India'}
            className="h-10 w-10 rounded-xl"
          />
          <span className="text-xs font-bold">{match?.teamAShort ?? 'IND'}</span>
        </div>

        <div className="text-center">
          <div className="mb-0.5 flex items-center justify-center gap-1">
            {isLive ? (
              <Badge variant="live" className="border-0 bg-red-600 px-2 py-0 text-[10px] text-white">
                <Radio className="h-2.5 w-2.5 animate-pulse" />
                {match?.status}
              </Badge>
            ) : (
              <Badge variant="outline" className="border-slate-300 px-2 py-0 text-[10px] text-slate-700">
                {match?.status ?? 'UPCOMING'}
              </Badge>
            )}
          </div>
          <div className="font-score text-5xl sm:text-6xl font-extrabold tracking-tight tabular-nums text-[#090D12]">
            {inn ? (
              <>
                <NumberTicker value={inn.runs} />/<NumberTicker value={inn.wickets} />
              </>
            ) : (
              scoreDisplay
            )}
          </div>
          <div className="text-xs font-medium text-slate-600 tabular-nums">{oversDisplay}</div>
        </div>

        <div className="flex min-w-[68px] flex-col items-center gap-1">
          <img
            src={match?.teamBLogo ?? '/crests/sl.svg'}
            alt={match?.teamBName ?? 'Sri Lanka'}
            className="h-10 w-10 rounded-xl"
          />
          <span className="text-xs font-bold">{match?.teamBShort ?? 'SL'}</span>
        </div>
      </Link>
    </TiltGlassCard>
  );
}
