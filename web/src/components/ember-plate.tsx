import type { FC } from 'react';

import { CardFrameProvider } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { Children } from '@/types';

type EmberPlateProps = Children & Partial<Record<'className', string>>;

export const EmberPlate: FC<EmberPlateProps> = ({ className, children }) => (
  <div
    className={cn(
      'dark relative isolate overflow-hidden rounded-3xl bg-background pb-10 text-foreground shadow-sheet [--muted-foreground:28_12%_76%] sm:pb-12',
      className
    )}
  >
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[min(100%,15rem)] bg-brand-glow opacity-75 reduced-transparency:opacity-50 sm:opacity-90"
    />

    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[min(75%,11rem)] fluted-glass"
    />

    <CardFrameProvider value="sheet">{children}</CardFrameProvider>
  </div>
);
