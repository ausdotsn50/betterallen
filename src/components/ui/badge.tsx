import * as React from 'react';

import { cn } from '@/lib/utils';

// shadcn Badge (ADR-0003: kapwa has none), on the shared tokens. Only
// the variants in use; no `asChild`, so it needs no Radix.
const variants = {
  default: 'bg-(--color-kapwa-bg-brand-weak) text-(--color-kapwa-brand-800)',
  secondary: 'bg-secondary text-secondary-foreground',
};

function Badge({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<'span'> & { variant?: keyof typeof variants }) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex w-fit max-w-full items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium [&>svg]:size-3 [&>svg]:shrink-0',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
