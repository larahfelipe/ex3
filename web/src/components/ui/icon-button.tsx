'use client';

import type { ComponentProps } from 'react';

import type { LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

import { Button, type ButtonProps } from './button';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

type TooltipPlacement = Pick<
  ComponentProps<typeof TooltipContent>,
  'side' | 'align'
>;

type IconButtonProps = Omit<ButtonProps, 'asChild' | 'children' | 'size'> &
  Record<'label', string> &
  Record<'icon', LucideIcon> &
  Partial<Record<'size', 'icon' | 'icon-sm'>> &
  Partial<Record<'iconClassName', string>> &
  Partial<Record<'tooltipSide', TooltipPlacement['side']>> &
  Partial<Record<'tooltipAlign', TooltipPlacement['align']>>;

const IconButton = ({
  label,
  icon: Icon,
  variant = 'ghost',
  size = 'icon-sm',
  iconClassName,
  tooltipSide,
  tooltipAlign,
  className,
  'aria-label': ariaLabel = label,
  ...props
}: IconButtonProps) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        type="button"
        variant={variant}
        size={size}
        aria-label={ariaLabel}
        className={cn('shrink-0', className)}
        {...props}
      >
        <Icon size={16} aria-hidden="true" className={iconClassName} />
      </Button>
    </TooltipTrigger>

    <TooltipContent side={tooltipSide} align={tooltipAlign}>
      {label}
    </TooltipContent>
  </Tooltip>
);

export { IconButton };
