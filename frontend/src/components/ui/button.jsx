import * as React from 'react';
import { cn } from '@/lib/utils';

const VARIANT_STYLES = {
  default: 'bg-brand-primary text-white hover:bg-brand-primary-dark shadow-xs',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-brand-border/60 border border-brand-border',
  outline: 'border border-brand-border bg-transparent hover:bg-brand-base text-brand-text',
  ghost: 'hover:bg-brand-primary/10 text-brand-text',
};

const SIZE_STYLES = {
  default: 'h-9 px-4 py-2 text-xs',
  sm: 'h-8 rounded-lg px-3 text-xs',
  lg: 'h-10 rounded-xl px-6 text-sm',
  icon: 'h-9 w-9 p-0',
};

const Button = React.forwardRef(
  ({ className, variant = 'default', size = 'default', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        VARIANT_STYLES[variant] || VARIANT_STYLES.default,
        SIZE_STYLES[size] || SIZE_STYLES.default,
        className
      )}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export { Button };
