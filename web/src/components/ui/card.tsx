'use client';

import { createContext, use } from 'react';
import type * as React from 'react';

import { cn } from '@/lib/utils';

export type CardFrame = 'sheet' | 'open';

const CardFrameContext = createContext<CardFrame>('sheet');

const FRAME_CLASSES = {
  sheet: 'rounded-2xl bg-surface text-surface-foreground shadow-sheet',
  open: 'border-t border-foreground/20'
} as const satisfies Record<CardFrame, string>;

const HEADER_PADDING = {
  sheet: 'p-4 sm:p-5',
  open: 'pt-4 pb-4 sm:pt-5'
} as const satisfies Record<CardFrame, string>;

const CONTENT_PADDING = {
  sheet: 'px-4 pb-4 sm:px-5 sm:pb-5',
  open: ''
} as const satisfies Record<CardFrame, string>;

const FOOTER_PADDING = {
  sheet: 'px-4 pb-4 sm:px-5 sm:pb-5',
  open: 'pt-4'
} as const satisfies Record<CardFrame, string>;

type CardProps = React.ComponentProps<'div'> &
  Partial<Record<'frame', CardFrame>>;

const CardFrameProvider = CardFrameContext;

const Card = ({ frame = 'sheet', className, ...props }: CardProps) => (
  <CardFrameContext value={frame}>
    <div className={cn(FRAME_CLASSES[frame], className)} {...props} />
  </CardFrameContext>
);

const CardHeader = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn(
      'flex flex-col space-y-1.5',
      HEADER_PADDING[use(CardFrameContext)],
      className
    )}
    {...props}
  />
);

const CardContent = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn(CONTENT_PADDING[use(CardFrameContext)], className)}
    {...props}
  />
);

const CardFooter = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn(
      'flex items-center',
      FOOTER_PADDING[use(CardFrameContext)],
      className
    )}
    {...props}
  />
);

export { Card, CardContent, CardFooter, CardFrameProvider, CardHeader };
