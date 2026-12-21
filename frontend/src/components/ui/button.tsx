import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors select-none cursor-pointer disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary-hover shadow-sm',
        secondary: 'bg-surface text-foreground border border-border hover:bg-surface-2',
        ghost: 'text-foreground hover:bg-surface-2',
        soft: 'bg-primary-soft text-primary hover:brightness-95',
        // free practice: one gold look wherever it appears, so it is found at a glance
        practice: 'bg-accent text-[#1c1608] font-semibold shadow-sm hover:brightness-110', // dark text: white on the gold is only 3.6:1
        success: 'bg-success text-white hover:opacity-90 dark:text-background',
        danger: 'text-danger border border-danger/30 hover:bg-danger-soft',
      },
      size: {
        sm: 'h-11 px-3 text-sm sm:h-8',
        md: 'h-11 px-4 sm:h-10',
        lg: 'h-12 px-5 text-base',
        icon: 'size-11 sm:size-9',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
