import { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Zap } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import type { BallRecord } from '@/types/cricket';

export function Stumps3DStage({ ball }: { ball?: BallRecord | null }) {
  const { silentMode } = useApp();
  const [manualStrikeKey, setManualStrikeKey] = useState(0);

  const isWicket = Boolean(ball?.wicket) || manualStrikeKey > 0;
  const triggerShatter = () => {
    setManualStrikeKey((k) => k + 1);
    window.setTimeout(() => setManualStrikeKey(0), 2200);
  };

  return (
    <TiltGlassCard className="overflow-hidden p-5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#7de2ff]">
          <Zap className="h-3.5 w-3.5 text-[#FFB547]" /> 3D Pitch & Stumps View
        </span>
        <button
          type="button"
          onClick={triggerShatter}
          className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#B8F55B] hover:bg-[#B8F55B] hover:text-[#090D12]"
        >
          Replay Bowl Impact
        </button>
      </div>

      {/* 3D Perspective Pitch Strip + Wooden Stumps & Flying Bails */}
      <div
        className="relative mt-4 flex h-44 items-end justify-center overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#07132c] via-[#0c2320] to-[#173623] pb-6"
        style={{ perspective: '750px' }}
      >
        {/* 3D Tilted Pitch Runway */}
        <div
          aria-hidden="true"
          className="absolute inset-x-10 bottom-0 h-36 border-x-2 border-white/30 bg-[#b89764]/35"
          style={{ transform: 'rotateX(62deg)', transformOrigin: 'bottom' }}
        >
          <div className="absolute inset-x-0 bottom-6 h-0.5 bg-white/70" />
        </div>

        {/* 3D Stumps + Bails */}
        <div className="pop-z-45 relative z-10 flex items-end gap-3">
          {/* Left (Leg) Stump */}
          <motion.div
            key={`s1-${ball?.seq ?? 0}-${manualStrikeKey}`}
            animate={
              silentMode
                ? {}
                : isWicket
                  ? { rotateZ: -26, x: -10, y: 6 }
                  : { rotateZ: 0, x: 0, y: 0 }
            }
            transition={{ type: 'spring', stiffness: 200, damping: 14 }}
            className="h-24 w-2 rounded-t-full bg-gradient-to-r from-[#fde68a] to-[#d97706] shadow-[0_0_12px_rgba(251,191,36,0.4)]"
          />
          {/* Middle Stump */}
          <motion.div
            key={`s2-${ball?.seq ?? 0}-${manualStrikeKey}`}
            animate={
              silentMode
                ? {}
                : isWicket
                  ? { rotateX: 35, rotateZ: 12, y: 4 }
                  : { rotateX: 0, rotateZ: 0, y: 0 }
            }
            transition={{ type: 'spring', stiffness: 200, damping: 14 }}
            className="h-24 w-2 rounded-t-full bg-gradient-to-r from-[#fde68a] to-[#d97706] shadow-[0_0_12px_rgba(251,191,36,0.4)]"
          />
          {/* Right (Off) Stump */}
          <motion.div
            key={`s3-${ball?.seq ?? 0}-${manualStrikeKey}`}
            animate={
              silentMode
                ? {}
                : isWicket
                  ? { rotateZ: 34, x: 14, y: 8 }
                  : { rotateZ: 0, x: 0, y: 0 }
            }
            transition={{ type: 'spring', stiffness: 200, damping: 14 }}
            className="h-24 w-2 rounded-t-full bg-gradient-to-r from-[#fde68a] to-[#d97706] shadow-[0_0_12px_rgba(251,191,36,0.4)]"
          />

          {/* Bails */}
          <motion.div
            key={`b1-${ball?.seq ?? 0}-${manualStrikeKey}`}
            animate={
              silentMode
                ? {}
                : isWicket
                  ? { y: -38, x: -22, rotate: -140, opacity: 0.4 }
                  : { y: 0, x: 0, rotate: 0, opacity: 1 }
            }
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="absolute -top-1.5 left-0 h-1.5 w-4 rounded-full bg-[#B8F55B]"
          />
          <motion.div
            key={`b2-${ball?.seq ?? 0}-${manualStrikeKey}`}
            animate={
              silentMode
                ? {}
                : isWicket
                  ? { y: -44, x: 24, rotate: 165, opacity: 0.4 }
                  : { y: 0, x: 0, rotate: 0, opacity: 1 }
            }
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="absolute -top-1.5 right-0 h-1.5 w-4 rounded-full bg-[#FFB547]"
          />
        </div>

        {/* Incoming Crimson Delivery Laser */}
        {!silentMode && (
          <motion.div
            key={`inball-${ball?.seq ?? 0}-${manualStrikeKey}`}
            initial={{ y: 45, scale: 0.4, opacity: 0.4 }}
            animate={{ y: -28, scale: 1.05, opacity: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="css-ball-3d absolute bottom-10 h-6 w-6 z-20"
          />
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between text-xs text-[#94A3B8]">
        <span className="flex items-center gap-1">
          <Sparkles className="h-3.5 w-3.5 text-[#B8F55B]" />
          {isWicket ? 'STUMPS SHATTERED!' : ball ? `${ball.bowler} bowling live` : 'Crease armed'}
        </span>
        <span className="font-mono text-[11px] text-[#ffe27a]">
          {ball ? `${ball.over}.${ball.ball}` : 'LIVE'}
        </span>
      </div>
    </TiltGlassCard>
  );
}
