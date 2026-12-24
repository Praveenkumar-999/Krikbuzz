import * as React from 'react';
import { Search } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function CommandDialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 max-w-xl bg-[#111821] border-white/15">
        <div className="flex flex-col">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export function CommandInput({
  value,
  onValueChange,
  placeholder,
  className,
}: {
  value: string;
  onValueChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className="flex items-center border-b border-white/10 px-4">
      <Search className="mr-2.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
      <input
        autoFocus
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder ?? 'Type a command or search...'}
        className={cn(
          'flex h-12 w-full bg-transparent text-sm text-[#F5F7FA] placeholder:text-[#94A3B8] focus:outline-none',
          className
        )}
      />
    </div>
  );
}

export function CommandList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn('max-h-[380px] overflow-y-auto p-2 space-y-2', className)}>{children}</div>;
}

export function CommandGroup({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
        {heading}
      </div>
      <div>{children}</div>
    </div>
  );
}

export function CommandItem({
  onSelect,
  children,
  className,
}: {
  onSelect: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-[#F5F7FA] transition hover:bg-[#B8F55B]/15 hover:text-[#B8F55B] focus:bg-[#B8F55B]/15 focus:outline-none',
        className
      )}
    >
      {children}
    </button>
  );
}
