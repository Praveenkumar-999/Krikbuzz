import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'motion/react';
import { useApp } from '@/contexts/AppContext';

export function ScrollBallNavigator() {
  const { pathname } = useLocation();
  const { silentMode } = useApp();
  const [sixShotBurst, setSixShotBurst] = useState(false);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  // Scroll-following 3D ball travels down the screen as you scroll
  const ballTop = useTransform(smoothProgress, [0, 1], ['14vh', '80vh']);
  const ballX = useTransform(smoothProgress, [0, 0.25, 0.5, 0.75, 1], [0, -28, 10, -22, 0]);
  const ballRotate = useTransform(smoothProgress, [0, 1], [0, 720]);

  // Whenever any page opens, the navbar batsman hits a SIX and launches the ball onto the page!
  useEffect(() => {
    if (silentMode) return;
    setSixShotBurst(true);
    const timer = window.setTimeout(() => setSixShotBurst(false), 1250);
    return () => window.clearTimeout(timer);
  }, [pathname, silentMode]);

  if (silentMode) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden="true">
      {/* Page-Open SIX Launch Arc */}
      <AnimatePresence>
        {sixShotBurst && (
          <motion.div
            key={`six-${pathname}`}
            initial={{ x: '18vw', y: '36px', scale: 0.45, opacity: 1, rotate: 0 }}
            animate={{
              x: ['18vw', '55vw', '90vw'],
              y: ['36px', '10vh', '16vh'],
              scale: [0.5, 1.35, 0.9],
              opacity: [1, 1, 0],
              rotate: 540,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            className="fixed left-0 top-0 flex items-center gap-2"
          >
            <div className="css-ball-3d h-10 w-10 shadow-[0_0_32px_var(--fx-accent,#b8f55b)]" />
            <span className="rounded-full bg-[#8b3dff] px-2.5 py-0.5 font-score text-sm font-extrabold tracking-wider text-white shadow-lg">
              SIX!
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scroll-Following Spinning 3D Crimson Cricket Ball */}
      <motion.div
        style={{ top: ballTop, x: ballX, rotate: ballRotate }}
        className="fixed right-3 sm:right-5 hidden md:flex items-center justify-center"
      >
        <div className="relative flex h-11 w-11 items-center justify-center">
          <div
            className="absolute -inset-2 rounded-full blur-md opacity-55"
            style={{ background: 'radial-gradient(circle, var(--fx-primary, #00e5ff), var(--fx-tertiary, #ff3d9a), transparent)' }}
          />
          <div className="css-ball-3d h-10 w-10 border border-white/30" />
        </div>
      </motion.div>
    </div>
  );
}
