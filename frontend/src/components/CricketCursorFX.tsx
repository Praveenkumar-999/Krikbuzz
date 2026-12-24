import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '@/contexts/AppContext';

interface ClickBurst {
  id: number;
  x: number;
  y: number;
  isButtonHit: boolean;
  label: string;
}

const HIT_LABELS = ['HIT!', '4!', '6!', 'SHOT!', 'BOOM!'];

export function CricketCursorFX() {
  const { silentMode } = useApp();
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [bursts, setBursts] = useState<ClickBurst[]>([]);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const active = fine && !reduced && !silentMode;
    setEnabled(active);

    if (active) {
      document.body.classList.add('krik-custom-cursor');
    } else {
      document.body.classList.remove('krik-custom-cursor');
    }
    return () => {
      document.body.classList.remove('krik-custom-cursor');
    };
  }, [silentMode]);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let mx = -100;
    let my = -100;

    const updateCursor = () => {
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      }
      rafId = 0;
    };

    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (!rafId) {
        rafId = requestAnimationFrame(updateCursor);
      }
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('button, a, [role="button"], select, input, summary, .cursor-pointer')
      );
      setHoverInteractive(isInteractive);
    };

    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isButtonHit = Boolean(
        target?.closest('button, a, [role="button"], select, .cursor-pointer')
      );
      const id = Date.now() + Math.random();
      const label = HIT_LABELS[Math.floor(Math.random() * HIT_LABELS.length)];
      setBursts((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY, isButtonHit, label }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 750);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      {/* Custom Cricket Cursor: Crimson Ball normally, Cricket Bat Strike Reticle on button/link hover */}
      <div
        ref={cursorRef}
        className="fixed left-0 top-0 -ml-4 -mt-4 will-change-transform"
        style={{ transform: 'translate3d(-100px, -100px, 0)' }}
      >
        {hoverInteractive ? (
          <div className="relative flex h-9 w-9 items-center justify-center transition-transform duration-150 scale-110">
            <div className="absolute inset-0 rounded-full border-2 border-[#B8F55B] shadow-[0_0_16px_rgba(184,245,91,0.75)] animate-pulse" />
            <svg viewBox="0 0 32 32" className="h-7 w-7 -rotate-12 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              <rect x="14" y="3" width="3.5" height="9" rx="1.5" fill="#00e5ff" />
              <path d="M12 12 H19.5 L20.5 27 C20.5 29 18.5 30 15.8 30 C13 30 11 29 11 27 Z" fill="#f3d7a4" stroke="#FFB547" strokeWidth="1.2" />
              <circle cx="24" cy="9" r="3" fill="#e5182f" stroke="#fff" strokeWidth="0.7" />
            </svg>
          </div>
        ) : (
          <div className="relative flex h-7 w-7 items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-[#7de2ff]/55" />
            <div
              className="h-3.5 w-3.5 rounded-full shadow-[0_0_12px_rgba(229,24,47,0.85)]"
              style={{ background: 'radial-gradient(circle at 30% 30%, #ff8a80, #c1121f 65%, #4a0006)' }}
            />
          </div>
        )}
      </div>

      {/* Ball-Hits-Click Impact Bursts */}
      <AnimatePresence>
        {bursts.map((b) => (
          <div
            key={b.id}
            style={{ left: b.x, top: b.y }}
            className="fixed -translate-x-1/2 -translate-y-1/2"
          >
            {/* Shockwave Ring */}
            <motion.div
              initial={{ scale: 0.2, opacity: 0.95 }}
              animate={{ scale: b.isButtonHit ? 2.6 : 1.7, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="h-12 w-12 rounded-full border-2 border-[#B8F55B] shadow-[0_0_20px_rgba(184,245,91,0.65)]"
            />

            {/* Rebounding Crimson Cricket Ball */}
            <motion.div
              initial={{ x: -16, y: 12, scale: 0.6, rotate: 0, opacity: 1 }}
              animate={{
                x: b.isButtonHit ? 48 : 26,
                y: b.isButtonHit ? -46 : -22,
                scale: b.isButtonHit ? 1.15 : 0.85,
                rotate: 420,
                opacity: 0,
              }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className="absolute left-2 top-2 h-6 w-6 rounded-full border border-white/60 shadow-[0_0_18px_rgba(229,24,47,0.9)]"
              style={{ background: 'radial-gradient(circle at 30% 30%, #ff8a80, #c1121f 55%, #4a0006)' }}
            />

            {/* Radiating Sparks */}
            {[0, 60, 120, 180, 240, 300].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <motion.span
                  key={deg}
                  initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                  animate={{ x: Math.cos(rad) * 38, y: Math.sin(rad) * 38, scale: 0, opacity: 0 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="absolute left-6 top-6 h-1.5 w-1.5 rounded-full bg-[#FFB547]"
                />
              );
            })}

            {b.isButtonHit && (
              <motion.span
                initial={{ y: -8, scale: 0.6, opacity: 1 }}
                animate={{ y: -38, scale: 1.1, opacity: 0 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="absolute left-6 top-0 font-score text-base font-extrabold tracking-wider text-[#B8F55B] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              >
                {b.label}
              </motion.span>
            )}
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
