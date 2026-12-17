import React from 'react';
import { cn } from '@/components/ui/Button';

interface BadgeProps {
  variant?: 'demo' | 'live' | 'info' | 'gray' | 'danger';
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant = 'info', children, className }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    demo: 'border border-[#F6E1AC] bg-[#FFF4D8] text-[#73500D]',
    live: 'border border-[#B7EAD6] bg-[#E5F8EF] text-[#08745B]',
    info: 'border border-[#C2EBF4] bg-[#E4F7FB] text-[#00667D]',
    gray: 'border border-[#D8E1EC] bg-[#EEF2F7] text-[#45566B]',
    danger: 'border border-[#F3C5C9] bg-[#FDEEEF] text-[#9E2B37]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold tracking-wide',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
