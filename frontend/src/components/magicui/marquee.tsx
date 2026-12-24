import * as React from 'react';
import { cn } from '@/lib/utils';

interface MarqueeProps extends React.HTMLAttributes<HTMLDivElement> {
  pauseOnHover?: boolean;
  disabled?: boolean;
  durationSeconds?: number;
}

export function Marquee({
  className,
  pauseOnHover = true,
  disabled = false,
  durationSeconds = 32,
  children,
  ...props
}: MarqueeProps) {
  if (disabled) {
    return (
      <div className={cn('flex gap-3 overflow-x-auto py-1', className)} {...props}>
        {children}
      </div>
    );
  }

  return (
    <div
      className={cn('group relative flex w-full overflow-hidden', className)}
      style={{ '--marquee-duration': `${durationSeconds}s` } as React.CSSProperties}
      {...props}
    >
      <div className={cn('animate-marquee flex shrink-0 items-center gap-3', pauseOnHover && 'group-hover:paused')}>
        <div className="flex shrink-0 items-center gap-3">{children}</div>
        <div className="flex shrink-0 items-center gap-3" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}
