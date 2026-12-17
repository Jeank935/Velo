import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'cyan' | 'soft' | 'danger';
  size?: 'sm' | 'md';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      default:
        'border-[#67768A] bg-white text-[#1E3264] hover:bg-[#F0F7FC]',
      primary:
        'border-[#1E3264] bg-[#1E3264] text-white hover:bg-[#142752] hover:shadow-[0_8px_22px_rgba(30,50,100,0.18)]',
      cyan:
        'border-[#006F87] bg-[#006F87] text-white hover:bg-[#00596D]',
      soft:
        'border-[#9BD5E3] bg-[#E9F8FC] text-[#006C82] hover:bg-[#D8F2F9]',
      danger:
        'border-[#F1CDD0] bg-white text-[#A63442] hover:bg-[#FFF3F4]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-[36px] px-3 py-1.5 text-xs',
      md: 'min-h-[44px] px-4 py-2 text-[13px]',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-[10px] border font-bold transition duration-150 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-50',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
