import type { FC } from 'react';

import { LoadingState } from '@/components/data-state';
import { Card, CardContent, Skeleton } from '@/components/ui';

const SECTIONS = ['first', 'second'];
const METRICS = ['first', 'second', 'third'];
const ROWS = ['first', 'second', 'third', 'fourth'];

export const ScreenSkeleton: FC<Record<'label', string>> = ({ label }) => (
  <LoadingState label={label}>
    <div aria-hidden="true" className="space-y-8">
      <Card>
        <CardContent className="space-y-6 pt-5 sm:pt-6">
          <div className="space-y-3">
            <Skeleton className="h-4 w-32" />

            <Skeleton className="h-12 w-64 max-w-full" />
          </div>

          <div className="flex flex-wrap gap-x-10 gap-y-4 border-t pt-5">
            {METRICS.map((metric) => (
              <div key={metric} className="space-y-2">
                <Skeleton className="h-4 w-24" />

                <Skeleton className="h-6 w-32" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-x-10 gap-y-8 xl:grid-cols-2">
        {SECTIONS.map((section) => (
          <Card key={section} frame="open">
            <CardContent className="space-y-4 pt-5">
              <Skeleton className="h-5 w-40" />

              {ROWS.map((row) => (
                <div key={row} className="flex justify-between gap-4 py-1">
                  <Skeleton className="h-4 w-2/5" />

                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </LoadingState>
);
