'use client';

import { useEffect, useRef } from 'react';

import { RefreshCw, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { Button } from '@/components/ui';

type ErrorProps = Record<'retry', VoidFunction>;

export default function PageError({ retry }: ErrorProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const t = useTranslations('common.fallback');

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className="flex min-h-[60dvh] items-center justify-center">
      <div className="w-full max-w-md space-y-6 text-center">
        <TriangleAlert
          aria-hidden="true"
          className="mx-auto size-8 text-muted-foreground"
        />

        <div className="space-y-2">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-xl font-semibold tracking-[-0.015em] text-balance focus:outline-hidden sm:text-2xl"
          >
            {t('title')}
          </h1>

          <p className="text-sm text-muted-foreground">{t('description')}</p>
        </div>

        <Button
          variant="secondary"
          className="gap-2 max-sm:w-full"
          onClick={() => retry()}
        >
          <RefreshCw aria-hidden="true" className="size-4" />

          <span>{t('retry')}</span>
        </Button>
      </div>
    </section>
  );
}
