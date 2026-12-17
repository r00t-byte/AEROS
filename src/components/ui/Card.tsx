import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

type CardVariant = 'default' | 'elevated' | 'interactive';

type CardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  variant?: CardVariant;
};

const variantStyles: Record<CardVariant, string> = {
  default: 'glass-panel',
  elevated: 'glass-panel-elevated',
  interactive: 'glass-panel-interactive cursor-pointer',
};

export function Card({ className, variant = 'default', children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl p-5 sm:p-6 transition-all duration-300 relative overflow-hidden',
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
