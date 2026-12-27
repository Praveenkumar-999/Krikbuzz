import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { MousePointer2 } from 'lucide-react';
import { useApp, type CursorMode } from '@/contexts/AppContext';

interface ClickBurst {
  id: number;
  x: number;
  y: number;
  isButtonHit: boolean;
  label: string;
}

const HIT_LABELS = ['HIT!', '4!', '6!', 'SHOT!', 'BOOM!'];

export function CricketCursorFX() {
  const { silentMode, cursorMode, setCursorMode } = useApp();
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [supportsFinePointer, setSupportsFinePointer] = useState(false);
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [bursts, setBursts] = useState<ClickBurst[]>([]);

  const enabled = supportsFinePointer && !silentMode && cursorMode !== 'native';

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSupportsFinePointer(fine && !reduced);
  }, []);

  useEffect(() => {
    if (enabled) {
      document.body.classList.add('krik-custom-cursor');
    } else {
      document.body.classList.remove('krik-custom-cursor');
    }
    return () => {
      document.body.classList.remove('krik-custom-cursor');
    };
  }, [enabled]);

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

  if (typeof document === 'undefined') return null;

  const sideModes: Array<{ id: CursorMode; label: string; title: string }> = [
    { id: 'ball', label: 'Ball', title: 'Cricket Ball Cursor' },
    { id: 'bat', label: 'Bat', title: 'Cricket Bat Cursor' },
    { id: 'native', label: 'Ptr', title: 'Original System Cursor' },
  ];

  const showBat = cursorMode === 'bat' || (cursorMode === 'ball' && hoverInteractive);

  return createPortal(
    <>
      {/* Dynamic Floating Side Navbar Cursor Switcher (Ball / Bat / Original) */}
      {supportsFinePointer && !silentMode && (
        <div
          role="group"
          aria-label="Cursor style switcher"
          className="fixed right-3 top-1/2 z-[99998] hidden -translate-y-1/2 flex-col items-center gap-1 rounded-2xl border border-white/15 bg-[#090D12]/85 p-1.5 backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.65)] md:flex"
        >
          <span className="px-1 pb-0.5 font-mono text-[8px] font-bold uppercase tracking-widest text-[#94A3B8]">
            FX
          </span>
          {sideModes.map((m) => {
            const active = cursorMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                title={m.title}
                onClick={() => setCursorMode(m.id)}
                className={`relative flex h-10 w-10 flex-col items-center justify-center rounded-xl text-[9px] font-bold transition-colors ${
                  active ? 'text-[#090D12]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="cursorModePill"
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#B8F55B] to-[#7de2ff] shadow-[0_0_16px_rgba(184,245,91,0.55)]"
                  />
                )}
                <span className="relative z-10 flex flex-col items-center justify-center gap-0.5">
                  {m.id === 'ball' && (
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/70"
                      style={{ background: 'radial-gradient(circle at 30% 30%, #ff8a80, #c1121f 65%, #4a0006)' }}
                    />
                  )}
                  {m.id === 'bat' && (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5">
                      <rect x="10.5" y="2" width="3" height="6.5" rx="1" fill={active ? '#090D12' : '#7de2ff'} />
                      <path d="M8.5 8.5 H15.5 L16 20 C16 21.5 14 22 12 22 C10 22 8 21.5 8 20 Z" fill="#f3d7a4" stroke="#FFB547" strokeWidth="1" />
                    </svg>
                  )}
                  {m.id === 'native' && <MousePointer2 className="h-3.5 w-3.5" />}
                  <span className="leading-none">{m.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {enabled && (
        <div className="pointer-events-none fixed inset-0 z-[99999] overflow-hidden" aria-hidden="true">
          {/* Custom Cricket Cursor: Crimson Ball or Golden Bat */}
          <div
            ref={cursorRef}
            className="fixed left-0 top-0 -ml-4 -mt-4 will-change-transform"
            style={{ transform: 'translate3d(-100px, -100px, 0)' }}
          >
            {showBat ? (
              <div className={`relative flex h-9 w-9 items-center justify-center transition-transform duration-150 ${hoverInteractive ? 'scale-115 -rotate-12' : 'scale-100'}`}>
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
      )}
    </>,
    document.body
  );
}
