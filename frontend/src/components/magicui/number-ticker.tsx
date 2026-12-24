import { useEffect, useState } from 'react';
import { useMotionValue, useSpring } from 'motion/react';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

export function NumberTicker({
  value,
  decimals = 0,
  className,
}: {
  value: number;
  decimals?: number;
  className?: string;
}) {
  const { silentMode } = useApp();
  const motionVal = useMotionValue(value);
  const springVal = useSpring(motionVal, { stiffness: 160, damping: 24 });
  const [display, setDisplay] = useState<string>(() => value.toFixed(decimals));

  useEffect(() => {
    if (silentMode) {
      setDisplay(value.toFixed(decimals));
      return;
    }
    motionVal.set(value);
  }, [value, decimals, motionVal, silentMode]);

  useEffect(() => {
    if (silentMode) return;
    const unsub = springVal.on('change', (latest) => {
      setDisplay(decimals > 0 ? latest.toFixed(decimals) : Math.round(latest).toString());
    });
    return () => unsub();
  }, [springVal, decimals, silentMode]);

  return <span className={cn('tabular-nums inline-block', className)}>{display}</span>;
}
