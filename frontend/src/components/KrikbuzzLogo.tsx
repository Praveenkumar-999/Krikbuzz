import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface KrikbuzzLogoProps {
  variant?: 'nav' | 'hero';
  swingKey?: number;
  silentMode?: boolean;
  className?: string;
}

/**
 * Custom KRIKBUZZ Wordmark:
 * - "K" is a batter lifting a willow bat in a K-shape hitting a glowing cricket ball
 * - "I" is a set of 3 vertical cricket stumps with bails
 */
function BatterKMark({
  className,
  swingKey = 0,
  silentMode = false,
}: {
  className?: string;
  swingKey?: number;
  silentMode?: boolean;
}) {
  return (
    <motion.svg
      key={swingKey}
      viewBox="0 0 58 68"
      className={cn('inline-block shrink-0 overflow-visible', className)}
      aria-hidden="true"
      initial={silentMode ? false : { scale: 0.96 }}
      animate={{ scale: 1 }}
      transition={{ duration: 0.35 }}
    >
      {/* Vertical Stem: Batter helmet + torso + planted front leg */}
      <circle cx="15" cy="11" r="6.2" fill="#F5F7FA" />
      <path d="M16 11 L23 11.5" stroke="#B8F55B" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M15 18 L15 62"
        stroke="#F5F7FA"
        strokeWidth="8.5"
        strokeLinecap="round"
      />
      {/* Jersey lime accent stripe */}
      <path
        d="M15 21 L15 39"
        stroke="#B8F55B"
        strokeWidth="4.2"
        strokeLinecap="round"
      />

      {/* Lower Diagonal of K: Back batting stance leg */}
      <path
        d="M17 37 L38 61"
        stroke="#F5F7FA"
        strokeWidth="7.8"
        strokeLinecap="round"
      />
      {/* Batting pad accent */}
      <path
        d="M27 49 L35 58"
        stroke="#7de2ff"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Upper Diagonal of K: Lifted arms + Golden Cricket Bat swinging upward */}
      <motion.g
        style={{ transformOrigin: '16px 31px' }}
        initial={silentMode ? false : { rotate: -14 }}
        animate={silentMode ? { rotate: 0 } : { rotate: [0, 8, 0] }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
      >
        <path
          d="M16 32 L29 21"
          stroke="#F5F7FA"
          strokeWidth="6.2"
          strokeLinecap="round"
        />
        {/* Bat Handle */}
        <path
          d="M28 22 L35 16"
          stroke="#00e5ff"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Willow Bat Blade */}
        <path
          d="M33 14 L46 4 L52 10 L38 20 Z"
          fill="#f3d7a4"
          stroke="#FFB547"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Impact Spark + Glowing Crimson Cricket Ball */}
      <motion.g
        initial={silentMode ? false : { scale: 0.85, opacity: 0.9 }}
        animate={silentMode ? { scale: 1, opacity: 1 } : { scale: [1, 1.15, 1], opacity: 1 }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        <circle cx="51" cy="6" r="5.6" fill="#e5182f" stroke="#ffffff" strokeWidth="1.1" />
        <path
          d="M47 4 Q51 6 55 8"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1"
          strokeDasharray="1.5 1.2"
        />
        {/* Hit lines */}
        <path d="M56 1 L59 -1" stroke="#B8F55B" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M57 8 L60 9" stroke="#FFB547" strokeWidth="1.5" strokeLinecap="round" />
      </motion.g>
    </motion.svg>
  );
}

function StumpsIMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 68"
      className={cn('inline-block shrink-0 overflow-visible', className)}
      aria-hidden="true"
    >
      {/* Glowing Bails on top */}
      <rect x="2.5" y="7" width="10.5" height="3.6" rx="1.8" fill="#B8F55B" />
      <rect x="15" y="7" width="10.5" height="3.6" rx="1.8" fill="#B8F55B" />
      {/* 3 Vertical Cricket Stumps */}
      <rect x="3" y="12" width="5.2" height="51" rx="2.6" fill="#f3d7a4" stroke="#FFB547" strokeWidth="1.2" />
      <rect x="11.4" y="12" width="5.2" height="51" rx="2.6" fill="#f3d7a4" stroke="#FFB547" strokeWidth="1.2" />
      <rect x="19.8" y="12" width="5.2" height="51" rx="2.6" fill="#f3d7a4" stroke="#FFB547" strokeWidth="1.2" />
      {/* Crease highlight */}
      <rect x="1" y="62.5" width="26" height="2.4" rx="1.2" fill="#7de2ff" opacity="0.85" />
    </svg>
  );
}

export function KrikbuzzLogo({
  variant = 'nav',
  swingKey = 0,
  silentMode = false,
  className,
}: KrikbuzzLogoProps) {
  if (variant === 'hero') {
    return (
      <span
        className={cn(
          'inline-flex items-end font-score font-extrabold uppercase tracking-tight leading-[0.82] select-none',
          'text-[14vw] sm:text-[6.8rem] lg:text-[8.2rem]',
          className
        )}
        aria-label="KRIKBUZZ"
      >
        <BatterKMark
          swingKey={swingKey}
          silentMode={silentMode}
          className="h-[0.94em] w-[0.8em] -mr-[0.04em] mb-[0.03em]"
        />
        <span className="gradient-shine">R</span>
        <StumpsIMark className="h-[0.9em] w-[0.38em] mx-[0.02em] mb-[0.03em]" />
        <span className="gradient-shine">KBUZZ</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center font-score text-xl font-extrabold uppercase tracking-wider text-[#F5F7FA] leading-none',
        className
      )}
      aria-label="KRIKBUZZ"
    >
      <BatterKMark
        swingKey={swingKey}
        silentMode={silentMode}
        className="h-[1.18em] w-[1.02em] -mr-[0.05em]"
      />
      <span>R</span>
      <StumpsIMark className="h-[1.08em] w-[0.46em] mx-[0.03em]" />
      <span>KBUZZ</span>
    </span>
  );
}
