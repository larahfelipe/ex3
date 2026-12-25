'use client';

import { useEffect, useRef, useState, type FC } from 'react';

import { useTranslations } from 'use-intl';

import { APP_ROUTES } from '@/common/constants';
import { cn } from '@/lib/utils';
import { OptimisticLink, useNavigation } from '@/providers/navigation-provider';

const FINANCE_PAGES = [
  { name: 'overview', path: APP_ROUTES.Protected.Finances },
  { name: 'bills', path: APP_ROUTES.Protected.FinanceBills },
  { name: 'cards', path: APP_ROUTES.Protected.FinanceCards },
  { name: 'income', path: APP_ROUTES.Protected.FinanceIncome },
  { name: 'budgets', path: APP_ROUTES.Protected.FinanceBudgets },
  { name: 'installments', path: APP_ROUTES.Protected.FinanceInstallments },
  { name: 'recurring', path: APP_ROUTES.Protected.FinanceRecurring },
  { name: 'calendar', path: APP_ROUTES.Protected.FinanceCalendar },
  { name: 'reports', path: APP_ROUTES.Protected.FinanceReports }
] as const;

export const FinanceNavigation: FC = () => {
  const t = useTranslations('finances.navigation');
  const { pathname } = useNavigation();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const list = listRef.current;

    if (scroller === null || list === null) return;

    const updateEdges = () => {
      const { scrollLeft, scrollWidth, clientWidth } = scroller;

      setCanScrollLeft(scrollLeft > 1);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 1);
    };

    updateEdges();
    scroller.addEventListener('scroll', updateEdges, { passive: true });

    const observer = new ResizeObserver(updateEdges);

    observer.observe(scroller);
    observer.observe(list);

    return () => {
      scroller.removeEventListener('scroll', updateEdges);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;

    if (scroller === null) return;

    scroller
      .querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  return (
    <nav aria-label={t('label')} className="relative -mx-4 sm:mx-0">
      <div
        ref={scrollerRef}
        className="scroll-px-8 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <ul
          ref={listRef}
          className="flex w-max min-w-full gap-1 border-b max-sm:px-4"
        >
          {FINANCE_PAGES.map(({ name, path }) => {
            const isCurrent = pathname === path;

            return (
              <li key={path}>
                <OptimisticLink
                  href={path}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'relative -mb-px inline-flex h-11 items-center px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:scale-x-0 after:rounded-full after:bg-primary after:transition-transform after:duration-300 after:ease-out hover:text-foreground focus-visible:rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset sm:h-10',
                    isCurrent && 'text-foreground after:scale-x-100'
                  )}
                >
                  {t(name)}
                </OptimisticLink>
              </li>
            );
          })}
        </ul>
      </div>

      {canScrollLeft && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-px left-0 w-8 bg-linear-to-r from-background to-transparent"
        />
      )}

      {canScrollRight && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-px right-0 w-8 bg-linear-to-l from-background to-transparent"
        />
      )}
    </nav>
  );
};
