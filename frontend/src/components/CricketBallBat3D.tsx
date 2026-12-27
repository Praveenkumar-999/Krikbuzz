import { motion, AnimatePresence } from 'motion/react';
import { Flame, Sparkles, Zap } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import type { BallRecord } from '@/types/cricket';

export function CricketBallBat3D({
  ball,
  compact = false,
}: {
  ball?: BallRecord | null;
  compact?: boolean;
}) {
  const { silentMode } = useApp();

  const isSix = ball?.runs === 6;
  const isFour = ball?.runs === 4;
  const isWicket = Boolean(ball?.wicket);
  const runs = ball?.totalRuns ?? 0;

  const eventLabel = isWicket
    ? `WICKET! ${ball?.dismissalType?.toUpperCase() ?? 'OUT'}`
    : isSix
      ? 'MAXIMUM +6!'
      : isFour
        ? 'CRACKING FOUR +4!'
        : ball?.extraType
          ? `${ball.extraType.replace('_', ' ').toUpperCase()} +${ball.extras}`
          : runs === 0
            ? 'DOT BALL'
            : `+${runs} RUN${runs > 1 ? 'S' : ''}`;

  const accentColor = isWicket
    ? '#EF4444'
    : isSix
      ? '#A855F7'
      : isFour
        ? '#3B82F6'
        : runs > 0
          ? '#B8F55B'
          : '#94A3B8';

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-white/15 bg-[#090D12] ${
        compact ? 'h-48' : 'h-64 sm:h-72'
      }`}
      style={{ perspective: '1000px' }}
    >
      {/* 3D Bat & Ball Background Asset */}
      <img
        src="/images/bat-ball-3d.jpg"
        alt="3D Cricket Bat and Ball Impact"
        className="absolute inset-0 h-full w-full object-cover opacity-45 mix-blend-screen"
      />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 60% 45%, ${accentColor}26 0%, rgba(9,13,18,0.88) 72%)`,
        }}
      />

      {/* 3D Perspective Pitch Floor */}
      <div
        aria-hidden="true"
        className="absolute inset-x-6 -bottom-6 h-32 rounded-full border border-white/10 bg-gradient-to-t from-[#132a1c]/80 to-transparent"
        style={{ transform: 'rotateX(65deg)' }}
      />

      {/* Animated 2D/3D Bat Swing & Spinning Cricket Ball */}
      <div className="relative z-10 flex h-full flex-col justify-between p-5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#111821]/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#F5F7FA] backdrop-blur">
            {isSix ? <Flame className="h-3.5 w-3.5 text-purple-400" /> : isFour ? <Zap className="h-3.5 w-3.5 text-blue-400" /> : <Sparkles className="h-3.5 w-3.5 text-[#B8F55B]" />}
            3D Ball Physics Stage
          </span>
          {ball && (
            <span className="font-mono text-xs text-[#94A3B8]">
              Ov {ball.over}.{ball.ball} • Seq #{ball.seq}
            </span>
          )}
        </div>

        {/* Center 3D Ball Arc & Bat Swing */}
        <div className="relative flex flex-1 items-center justify-center" style={{ transformStyle: 'preserve-3d' }}>
          {/* Bat SVG swinging */}
          <motion.svg
            key={`bat-${ball?.seq ?? 0}`}
            viewBox="0 0 120 120"
            className="h-28 w-28 drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)]"
            initial={silentMode ? false : { rotateZ: -38, rotateY: -22, scale: 0.94 }}
            animate={
              silentMode
                ? { rotateZ: 0 }
                : isWicket
                  ? { rotateZ: 15, rotateY: 18, opacity: 0.7 }
                  : { rotateZ: isSix || isFour ? 26 : 8, rotateY: 20, scale: 1.04 }
            }
            transition={{ type: 'spring', stiffness: 220, damping: 16 }}
          >
            {/* Bat Handle */}
            <rect x="54" y="8" width="8" height="28" rx="3" fill="#1E293B" stroke="#B8F55B" strokeWidth="1.5" />
            {/* Willow Blade */}
            <path
              d="M47 36 H69 L72 98 C72 104 66 108 58 108 C50 108 44 104 44 98 Z"
              fill="url(#willow)"
              stroke="#FFB547"
              strokeWidth="1.5"
            />
            <defs>
              <linearGradient id="willow" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f3d7a4" />
                <stop offset="100%" stopColor="#c59452" />
              </linearGradient>
            </defs>
          </motion.svg>

          {/* Spinning 3D Crimson Leather Ball */}
          <motion.div
            key={`ball-${ball?.seq ?? 0}`}
            initial={silentMode ? false : { x: -75, y: 20, scale: 0.7, rotate: 0 }}
            animate={
              silentMode
                ? { x: 25, y: 0, scale: 1 }
                : isSix
                  ? { x: 92, y: -42, scale: 1.35, rotate: 540 }
                  : isFour
                    ? { x: 98, y: 12, scale: 1.15, rotate: 360 }
                    : isWicket
                      ? { x: 8, y: 18, scale: 1.05, rotate: 180 }
                      : { x: 46, y: -6, scale: 1, rotate: 220 }
            }
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="relative -ml-6 flex h-11 w-11 items-center justify-center rounded-full shadow-[0_0_24px_rgba(239,68,68,0.55)]"
            style={{
              background: 'radial-gradient(circle at 32% 30%, #ff6b6b 0%, #b91c1c 58%, #450a0a 100%)',
              border: `2px solid ${accentColor}`,
            }}
          >
            {/* Stitched Cricket Ball Seam */}
            <div className="h-full w-[3px] rotate-12 border-x border-dashed border-white/90" />
          </motion.div>

          {/* Impact Pulse Ring */}
          {!silentMode && (isSix || isFour || isWicket) && (
            <motion.div
              key={`ring-${ball?.seq ?? 0}`}
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 2.2, opacity: 0 }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
              className="pointer-events-none absolute h-20 w-20 rounded-full border-2"
              style={{ borderColor: accentColor }}
            />
          )}
        </div>

        {/* Bottom Event Readout */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`lbl-${ball?.seq ?? 0}`}
            initial={silentMode ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111821]/85 px-4 py-2 backdrop-blur"
          >
            <div>
              <div className="font-score text-2xl font-extrabold tracking-wide" style={{ color: accentColor }}>
                {eventLabel}
              </div>
              <div className="text-[11px] text-[#94A3B8]">
                {ball ? `${ball.batsman} vs ${ball.bowler}` : 'Awaiting next delivery'}
              </div>
            </div>
            {ball && (
              <div className="text-right font-mono text-xs text-[#F5F7FA] space-y-0.5">
                {ball.speedKmh ? (
                  <div>
                    Speed: <span className="text-[#FFB547] font-bold">{ball.speedKmh} km/h</span>
                  </div>
                ) : null}
                <div>
                  {ball.shotRegion ? (
                    <>Shot/Zone: <span className="text-[#B8F55B]">{ball.shotRegion.replace(/_/g, ' ')}</span></>
                  ) : (
                    <span className="text-[#94A3B8]">Speed / Zone: {ball.speedKmh ? 'Verified' : 'Awaiting radar'}</span>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
