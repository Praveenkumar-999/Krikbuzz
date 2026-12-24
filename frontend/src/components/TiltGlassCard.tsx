import * as React from 'react';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

export function TiltGlassCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { silentMode } = useApp();

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (silentMode) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--rx', `${(0.5 - y) * 12}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * 12}deg`);
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  };

  const handleLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={cn('tilt-glass', className)}
    >
      {children}
    </div>
  );
}
