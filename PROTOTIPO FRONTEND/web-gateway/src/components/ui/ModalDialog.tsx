import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function ModalDialog({
  open,
  title,
  onClose,
  children,
  maxWidthClass = 'max-w-[520px]',
}: ModalDialogProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0B1B38]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-[18px] border border-[#DCE5F2] bg-white p-5 text-[#19263E] shadow-2xl ${maxWidthClass}`}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id="modal-dialog-title" className="m-0 text-lg font-extrabold text-[#1E3264]">
            {title}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-[#DCE5F2] bg-[#F5F7FB] text-[#1E3264] hover:bg-[#E7F8FB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
