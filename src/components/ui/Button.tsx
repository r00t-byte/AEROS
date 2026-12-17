import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
};

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-neon-blue hover:from-sky-400 hover:to-blue-500 hover:shadow-lg active:scale-[0.98] border border-sky-400/30',
  secondary:
    'border border-white/10 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1] hover:text-white hover:border-white/20 active:scale-[0.98]',
  ghost:
    'text-slate-300 hover:bg-white/[0.08] hover:text-white active:scale-[0.98]',
  danger:
    'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-neon-red hover:from-rose-400 hover:to-red-500 hover:shadow-lg active:scale-[0.98] border border-rose-400/30',
  outline:
    'border border-brand-blue/30 bg-transparent text-brand-blue hover:bg-brand-blue/10 active:scale-[0.98]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs tracking-wide',
  md: 'h-9 px-4 text-sm',
  lg: 'h-11 px-5 text-base',
};

export function Button({ className, variant = 'secondary', size = 'md', children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 select-none focus:outline-none focus:ring-2 focus:ring-brand-blue/40 focus:ring-offset-0 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
