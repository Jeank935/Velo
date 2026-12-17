import logoWhite from '@/assets/lojagas-logo-white.svg';
import logoColor from '@/assets/lojagas-logo-color.svg';

interface LojagasLogoProps {
  variant?: 'white' | 'color';
  className?: string;
}

export function LojagasLogo({ variant = 'white', className = 'w-[122px] max-h-[56px] object-contain object-left' }: LojagasLogoProps) {
  return (
    <img
      src={variant === 'white' ? logoWhite : logoColor}
      alt="LOJAGAS — calor de hogar"
      className={className}
    />
  );
}
