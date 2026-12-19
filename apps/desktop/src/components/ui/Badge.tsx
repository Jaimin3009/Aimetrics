import { forwardRef } from 'react';
import type { HTMLAttributes } from 'react';

export type BadgeVariant = 'info' | 'warn' | 'danger' | 'ok' | 'neutral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className = '', variant = 'neutral', size = 'md', children, ...props }, ref) => {
    const variantClasses = {
      info: 'badge-info',
      warn: 'badge-warn',
      danger: 'badge-danger',
      ok: 'badge-ok',
      neutral:
        'bg-[var(--color-surface-2)] text-[var(--color-muted)] border border-[var(--color-border)]',
    }[variant];

    const sizeClasses = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-sm',
    }[size];

    const combinedClasses =
      `badge inline-flex items-center font-medium rounded ${variantClasses} ${sizeClasses} ${className}`.trim();

    return (
      <span ref={ref} className={combinedClasses} {...props}>
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';
