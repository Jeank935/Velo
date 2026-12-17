import React from 'react';
import { cn } from '@/components/ui/Button';

interface CardProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Card({ title, subtitle, action, children, className }: CardProps) {
  return (
    <section className={cn('lojagas-card min-w-0', className)}>
      {(title || subtitle || action) && (
        <div className="lojagas-card-header flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-4">
          <div className="min-w-0">
            {title && (
              <h2 className="m-0 text-[15px] font-extrabold tracking-[-0.015em] text-[#172F57]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-[#53647A]">{subtitle}</p>
            )}
          </div>
          {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </div>
      )}
      <div className="lojagas-card-body px-5 pb-5">{children}</div>
    </section>
  );
}
