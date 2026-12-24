import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[#B8F55B]/30 bg-[#B8F55B]/15 text-[#B8F55B]',
        amber: 'border-[#FFB547]/30 bg-[#FFB547]/15 text-[#FFB547]',
        live: 'border-red-500/40 bg-red-500/15 text-red-400',
        secondary: 'border-white/10 bg-[#151F29] text-[#94A3B8]',
        outline: 'border-white/15 text-[#F5F7FA]',
        verified: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
