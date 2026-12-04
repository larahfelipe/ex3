'use client';

import type { ComponentProps, FC } from 'react';

import { cn } from '@/lib/utils';

type SwitchProps = Omit<
  ComponentProps<'button'>,
  'onChange' | 'role' | 'type'
> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export const Switch: FC<SwitchProps> = ({
  checked,
  onCheckedChange,
  disabled,
  className,
  onClick,
  ...props
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    data-state={checked ? 'checked' : 'unchecked'}
    onClick={(event) => {
      onClick?.(event);

      if (!event.defaultPrevented && !disabled) onCheckedChange(!checked);
    }}
    className={cn(
      'inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
      checked ? 'bg-primary' : 'bg-input',
      className
    )}
    {...props}
  >
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none block size-5 rounded-full bg-background shadow-xs ring-0 transition-transform',
        checked ? 'translate-x-5' : 'translate-x-0'
      )}
    />
  </button>
);
