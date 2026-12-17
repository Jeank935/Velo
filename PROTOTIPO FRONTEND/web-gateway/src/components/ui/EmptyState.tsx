import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-[#C7D7E6] bg-[#F9FBFD] p-6 text-center">
      <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-full bg-[#E7F8FB] text-[#006C82]">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="m-0 text-sm font-bold text-[#1E3264]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-xs text-[#53647A]">{description}</p>
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}
