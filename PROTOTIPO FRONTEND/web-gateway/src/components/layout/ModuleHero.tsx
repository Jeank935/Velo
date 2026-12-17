import React, { useEffect, useRef } from 'react';

interface ModuleHeroProps {
  overline: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  accentColor?: string;
  actions?: React.ReactNode;
}

export function ModuleHero({
  overline,
  title,
  description,
  icon,
  accentColor = '#009DC0',
  actions,
}: ModuleHeroProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [title]);

  return (
    <section className="lojagas-card relative flex flex-wrap items-center justify-between gap-5 overflow-hidden px-6 py-5">
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-[5px]"
        style={{ backgroundColor: accentColor }}
      />
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div
          aria-hidden="true"
          className="hidden h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#E9F7FA] text-[#006C82] sm:grid"
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.09em] text-[#006C82]">
            <span aria-hidden="true" className="h-[3px] w-4 rounded-full bg-[#F4A713]" />
            <span>{overline}</span>
          </div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="mt-1.5 text-[clamp(1.375rem,2vw,1.9rem)] font-extrabold leading-tight tracking-[-0.03em] text-[#182F57] outline-none"
          >
            {title}
          </h1>
          <p className="mt-1 max-w-[740px] text-xs leading-relaxed text-[#53647A] sm:text-[13px]">
            {description}
          </p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </section>
  );
}
