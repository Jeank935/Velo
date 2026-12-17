import React from 'react';
import { cn } from '@/components/ui/Button';

interface KpiCardProps {
  label: string;
  value: string;
  caption: string;
  icon: React.ReactNode;
  highlight?: boolean;
  className?: string;
}

export function KpiCard({ label, value, caption, icon, highlight, className }: KpiCardProps) {
  return (
    <article
      className={cn(
        'lojagas-card relative overflow-hidden p-4 transition-shadow',
        highlight && 'border-[#89D2E0] bg-gradient-to-br from-white to-[#F2FBFE]',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-28 w-28 rounded-full bg-[#EAF7FB]"
      />
      <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-[#53647A]">
        <span>{label}</span>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-[#E7F7FA] text-[#006C82]">
          {icon}
        </span>
      </div>
      <div className="relative z-10 my-1.5 break-words text-[clamp(1.45rem,2.1vw,2rem)] font-extrabold leading-tight tracking-[-0.04em] text-[#1E3264] tabular-nums">
        {value}
      </div>
      <div className="relative z-10 text-xs text-[#53647A]">{caption}</div>
    </article>
  );
}
