import type * as React from 'react';

import { Slot } from '@radix-ui/react-slot';

import { cn } from '@/lib/utils';

const BUTTON_BASE =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-[color,background-color,border-color,box-shadow,scale] duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:active:scale-100 motion-safe:active:scale-98';

const BUTTON_VARIANTS = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/90',
  destructive:
    'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  'destructive-subtle':
    'border border-destructive/25 bg-destructive/10 text-destructive hover:border-destructive/40 hover:bg-destructive/12 active:bg-destructive/14',
  success: 'bg-positive text-positive-foreground hover:bg-positive/90',
  outline:
    'border border-foreground/15 bg-surface shadow-surface hover:border-foreground/30 hover:bg-accent hover:text-accent-foreground',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
  'ghost-destructive':
    'text-destructive hover:bg-destructive/10 hover:text-destructive',
  link: 'text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-primary hover:decoration-2 in-[td,th]:decoration-transparent in-[td,th]:hover:decoration-primary'
} as const;

const BUTTON_SIZES = {
  default: 'h-(--control-height) px-4 py-2',
  sm: 'h-(--control-height) rounded-md px-3',
  xs: 'h-11 rounded-md px-2.5 sm:h-8 pointer-coarse:h-11',
  xxs: 'relative h-8 rounded-md px-2 before:absolute before:-inset-x-1 before:-inset-y-1.5 sm:h-6 sm:before:inset-0 pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-1.5',
  lg: 'h-(--field-height) rounded-md px-6',
  icon: 'size-(--control-height)',
  'icon-sm': 'size-11 rounded-md sm:size-8 pointer-coarse:size-11'
} as const;

type ButtonVariants = Partial<{
  variant: keyof typeof BUTTON_VARIANTS;
  size: keyof typeof BUTTON_SIZES;
}>;

const buttonVariants = ({
  variant = 'default',
  size = 'default',
  className
}: ButtonVariants & Partial<Record<'className', string>> = {}) =>
  cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);

export type ButtonProps = React.ComponentProps<'button'> &
  ButtonVariants &
  Partial<Record<'asChild', boolean>>;

const Button = ({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) => {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp className={buttonVariants({ variant, size, className })} {...props} />
  );
};

export { Button, buttonVariants };
