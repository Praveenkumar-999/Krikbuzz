import { Link } from 'react-router-dom';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import { pickFeaturedMatch } from '@/hooks/useActiveMatch';
import type { MatchListItem } from '@/types/cricket';

export function MatchdayArcWidget({
  matches,
  teamASupportPct = 62,
  teamBSupportPct = 38,
}: {
  matches: MatchListItem[];
  teamASupportPct?: number;
  teamBSupportPct?: number;
}) {
  const demo = pickFeaturedMatch(matches);
  const inn = demo?.inningsSummary?.[demo.inningsSummary.length - 1];

  return (
    <TiltGlassCard className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#1b2538] via-[#151F29] to-[#111821] p-5 shadow-2xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#B8F55B]">
            MATCHDAY RADAR
          </p>
          <h3 className="font-display text-xl font-bold tracking-tight text-[#F5F7FA]">
            CRICKET <span className="text-[#FFB547] italic">LIVE PULSE</span>
          </h3>
        </div>
        <span className="rounded-full bg-[#B8F55B]/15 px-2.5 py-1 font-mono text-xs font-semibold text-[#B8F55B]">
          {demo?.format ?? 'T20'}
        </span>
      </div>

      {/* Curved Semicircular Arc inspired by Reference Image 3 */}
      <div className="relative mt-4 flex flex-col items-center py-3">
        <svg viewBox="0 0 280 90" className="w-full max-w-[270px] overflow-visible">
          <path
            d="M 20 82 A 120 85 0 0 1 260 82"
            fill="none"
            stroke="rgba(184,245,91,0.22)"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M 65 44 A 120 85 0 0 1 215 44"
            fill="none"
            stroke="#B8F55B"
            strokeOpacity="0.4"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <polygon points="140,36 135,48 145,48" fill="#FFB547" />
        </svg>

        <div className=" -mt-10 flex items-center justify-center gap-6">
          <img src={demo?.teamALogo ?? '/crests/ind.svg'} alt={demo?.teamAShort ?? 'IND'} className="h-10 w-10 rounded-full border border-white/20 bg-[#090D12] p-1" />
          <div className="text-center">
            <div className="font-display text-2xl font-bold tabular-nums text-[#F5F7FA]">
              {inn ? `${inn.runs}/${inn.wickets}` : 'LIVE'}
            </div>
            <div className="text-[11px] font-mono text-[#94A3B8]">
              {inn ? `CRR ${inn.runRate}` : 'READY'}
            </div>
          </div>
          <img src={demo?.teamBLogo ?? '/crests/sl.svg'} alt={demo?.teamBShort ?? 'SL'} className="h-10 w-10 rounded-full border border-white/20 bg-[#090D12] p-1" />
        </div>
      </div>

      {/* Fan Sentiment Split Bar inspired by Image 3's 72% / 28% */}
      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#B8F55B]">
            {demo?.teamAShort ?? 'IND'} {teamASupportPct}% Fan Pulse
          </span>
          <span className="text-[10px] text-[#94A3B8]">Fan sentiment only</span>
          <span className="font-semibold text-[#FFB547]">
            {teamBSupportPct}% {demo?.teamBShort ?? 'SL'}
          </span>
        </div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[#090D12]">
          <div style={{ width: `${teamASupportPct}%` }} className="bg-[#B8F55B] transition-all duration-500" />
          <div style={{ width: `${teamBSupportPct}%` }} className="bg-[#FFB547] transition-all duration-500" />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
        <span className="text-[#94A3B8]">{matches.length} tracked fixtures</span>
        <Link to="/stadium" className="font-semibold text-[#B8F55B] hover:underline">
          Open Fan Stadium →
        </Link>
      </div>
    </TiltGlassCard>
  );
}
