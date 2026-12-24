import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8F55B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D12] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
  {
    variants: {
      variant: {
        default: 'bg-[#B8F55B] text-[#090D12] font-semibold hover:bg-[#c8fa7a] shadow-[0_0_24px_rgba(184,245,91,0.2)]',
        secondary: 'bg-[#151F29] text-[#F5F7FA] border border-white/10 hover:bg-[#1c2836]',
        amber: 'bg-[#FFB547] text-[#090D12] font-semibold hover:bg-[#ffc366]',
        destructive: 'bg-red-500/90 text-white hover:bg-red-500',
        outline: 'border border-white/15 bg-transparent text-[#F5F7FA] hover:bg-white/5',
        ghost: 'text-[#94A3B8] hover:text-[#F5F7FA] hover:bg-white/5',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-8 px-3.5 text-xs',
        lg: 'h-12 px-7 text-base',
        xl: 'h-14 px-8 text-lg',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
