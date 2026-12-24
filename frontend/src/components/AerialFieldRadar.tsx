import { motion } from 'motion/react';
import { useApp } from '@/contexts/AppContext';
import { TiltGlassCard } from '@/components/TiltGlassCard';

const FIELD_POSITIONS: Array<{ id: number; label: string; region: string; x: number; y: number }> = [
  { id: 1, label: 'Keeper', region: 'keeper', x: 50, y: 20 },
  { id: 2, label: 'Third Man', region: 'third_man', x: 25, y: 22 },
  { id: 3, label: 'Point', region: 'point', x: 20, y: 42 },
  { id: 4, label: 'Cover', region: 'cover', x: 24, y: 65 },
  { id: 5, label: 'Long On', region: 'long_on', x: 64, y: 84 },
  { id: 6, label: 'Straight', region: 'straight', x: 46, y: 86 },
  { id: 7, label: 'Midwicket', region: 'midwicket', x: 78, y: 62 },
  { id: 8, label: 'Square Leg', region: 'square_leg', x: 82, y: 40 },
  { id: 9, label: 'Fine Leg', region: 'fine_leg', x: 74, y: 22 },
];

export function AerialFieldRadar({
  activeRegion,
  lastBallLabel,
  batsman,
}: {
  activeRegion?: string | null;
  lastBallLabel?: string;
  batsman?: string;
}) {
  const { silentMode } = useApp();
  const target = FIELD_POSITIONS.find((p) => p.region === activeRegion) ?? FIELD_POSITIONS[3];

  return (
    <TiltGlassCard className="overflow-hidden rounded-2xl bg-[#0d1814] p-4">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold uppercase tracking-wider text-[#B8F55B]">
          Live Pitch & Field Radar
        </span>
        <span className="text-[#94A3B8]">
          {activeRegion ? activeRegion.replace('_', ' ').toUpperCase() : 'FIELD SET'}
        </span>
      </div>

      {/* Aerial Oval Pitch inspired by Reference Images 1 & 2 */}
      <div className="relative mx-auto aspect-square max-w-[230px]">
        <svg viewBox="0 0 100 100" className="h-full w-full">
          {/* Outer turf rings */}
          <ellipse cx="50" cy="50" rx="46" ry="46" fill="#132a1c" stroke="#B8F55B" strokeOpacity="0.35" strokeWidth="1" />
          <ellipse cx="50" cy="50" rx="34" ry="34" fill="#183623" stroke="rgba(255,255,255,0.12)" strokeDasharray="2 2" strokeWidth="0.6" />
          <ellipse cx="50" cy="50" rx="22" ry="22" fill="#1d4029" />
          {/* 22-yard pitch strip */}
          <rect x="46" y="34" width="8" height="32" rx="1.5" fill="#c2a376" opacity="0.88" />
          <line x1="45" y1="38" x2="55" y2="38" stroke="#F5F7FA" strokeWidth="0.5" />
          <line x1="45" y1="62" x2="55" y2="62" stroke="#F5F7FA" strokeWidth="0.5" />

          {/* Animated ball trajectory from striker crease (50,38) to shot region */}
          <motion.line
            key={`${target.region}-${lastBallLabel}`}
            x1="50"
            y1="38"
            x2={target.x}
            y2={target.y}
            stroke="#B8F55B"
            strokeWidth="1.4"
            strokeLinecap="round"
            initial={silentMode ? false : { pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: 1, opacity: 0.95 }}
            transition={{ duration: 0.45 }}
          />
          <circle cx={target.x} cy={target.y} r="3.2" fill="#FFB547" />
        </svg>

        {FIELD_POSITIONS.map((pos) => {
          const isHot = pos.region === target.region;
          return (
            <div
              key={pos.id}
              title={pos.label}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold transition-all ${
                isHot
                  ? 'bg-[#B8F55B] text-[#090D12] ring-4 ring-[#B8F55B]/30 scale-110'
                  : 'bg-[#151F29]/90 text-[#F5F7FA] border border-white/25'
              }`}
            >
              {pos.id}
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between rounded-xl bg-[#090D12]/70 px-3 py-1.5 text-xs">
        <span className="text-[#94A3B8] truncate">{batsman ?? 'Striker'}</span>
        <span className="font-mono font-semibold text-[#B8F55B]">{lastBallLabel ?? 'LIVE'}</span>
      </div>
    </TiltGlassCard>
  );
}
