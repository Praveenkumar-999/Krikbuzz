import { useEffect, useRef } from 'react';
import { useApp, type EffectTheme } from '@/contexts/AppContext';

const THEME_HUE_OFFSET: Record<EffectTheme, [number, number]> = {
  'cyber-stadium': [185, 320],
  'aurora-emerald': [88, 175],
  'crimson-fire': [340, 48],
  'solar-gold': [36, 205],
};

export function WaveCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { silentMode, effectTheme } = useApp();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const staticRender = silentMode || prefersReduced;
    const [hueStart, hueEnd] = THEME_HUE_OFFSET[effectTheme] ?? [185, 320];

    let rafId = 0;

    const draw = (t: number) => {
      const w = (canvas.width = canvas.clientWidth);
      const h = (canvas.height = canvas.clientHeight);
      ctx.clearRect(0, 0, w, h);

      for (let z = 0; z < 32; z++) {
        const depth = z / 32;
        for (let x = 0; x <= 64; x++) {
          const y =
            h * (0.32 + depth * 0.72) +
            Math.sin(x * 0.22 + z * 0.3 + t / 950) * 42 * (depth + 0.28);
          const span = Math.abs(hueEnd - hueStart);
          const hue = (hueStart + ((x * 4 + z * 3 + t / 50) % Math.max(40, span))) % 360;
          ctx.fillStyle = `hsla(${hue}, 92%, 62%, ${0.14 + depth * 0.55})`;
          const size = 1.8 + depth * 3.4;
          ctx.fillRect((x / 64 - 0.5) * w * (1 + depth) + w / 2, y, size, size);
        }
      }

      if (!staticRender) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [silentMode, effectTheme]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full opacity-75" aria-hidden="true" />;
}
