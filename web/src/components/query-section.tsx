import { useEffect, useId, useRef, type ReactNode } from 'react';

import type { UseQueryResult } from '@tanstack/react-query';

import { ErrorState, StaleState } from '@/components/data-state';
import { EmberPlate } from '@/components/ember-plate';
import { SectionHeader } from '@/components/section-header';
import { Card, CardContent } from '@/components/ui';
import type { ApiProxyErrorData } from '@/lib/axios';
import { APPEAR_CLASS } from '@/lib/motion';
import { cn } from '@/lib/utils';

type QuerySectionSurface = 'card' | 'plate' | 'open';

const SURFACES = {
  card: Card,
  plate: EmberPlate,
  open: 'div'
} as const satisfies Record<QuerySectionSurface, unknown>;

type QuerySectionProps<Content> = {
  title: string;
  action?: ReactNode;
  className?: string;
  surface?: QuerySectionSurface;
  query: Pick<
    UseQueryResult<Content, ApiProxyErrorData>,
    'data' | 'isError' | 'isRefetchError' | 'isFetching' | 'refetch'
  >;
  errorMessage: string;
  loading: ReactNode;
  empty: ReactNode;
  isEmpty: (content: Content) => boolean;
  children: (content: Content) => ReactNode;
};

export const QuerySection = <Content,>({
  title,
  action,
  className,
  surface = 'card',
  query,
  errorMessage,
  loading,
  empty,
  isEmpty,
  children
}: QuerySectionProps<Content>) => {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasFocusWithin = useRef(false);
  const { data, isError, isRefetchError, isFetching, refetch } = query;

  const isLoading = data === undefined && !isError;
  const Surface = SURFACES[surface];
  const isOpen = surface === 'open';
  const shownContent = data !== undefined && !isEmpty(data) ? data : undefined;
  const previousShownContent = useRef(shownContent);

  useEffect(() => {
    const previous = previousShownContent.current;
    previousShownContent.current = shownContent;

    if (previous === undefined || previous === shownContent) return;
    if (!hasFocusWithin.current) return;
    if (
      document.activeElement !== null &&
      document.activeElement !== document.body
    )
      return;

    headingRef.current?.focus();
  }, [shownContent]);

  return (
    <section
      aria-labelledby={headingId}
      className={cn('min-w-0', className)}
      onFocus={() => {
        hasFocusWithin.current = true;
      }}
      onBlur={({ relatedTarget }) => {
        if (relatedTarget !== null) hasFocusWithin.current = false;
      }}
    >
      <Surface className="h-full">
        <SectionHeader
          ref={headingRef}
          id={headingId}
          title={title}
          action={action}
          className={cn(isOpen && 'px-0 pt-0 sm:px-0 sm:pt-0')}
        />

        <CardContent
          aria-busy={isLoading}
          className={cn(isOpen && 'px-0 pb-0 sm:px-0 sm:pb-0')}
        >
          {isRefetchError && (
            <div className="mb-4">
              <StaleState isRetrying={isFetching} onRetry={refetch} />
            </div>
          )}

          {isLoading && loading}

          {data === undefined && isError && (
            <ErrorState message={errorMessage} onRetry={refetch} />
          )}

          {data !== undefined &&
            (isEmpty(data) ? (
              empty
            ) : (
              <div className={APPEAR_CLASS}>{children(data)}</div>
            ))}
        </CardContent>
      </Surface>
    </section>
  );
};
