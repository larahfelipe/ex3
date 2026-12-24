import type { FC, ReactNode } from 'react';

import Link from 'next/link';

import { ArrowUpRight } from 'lucide-react';

import { HERO_VALUE_CLASS } from '@/components/financial';
import { cn } from '@/lib/utils';

type LinkedMetricProps = Record<'label' | 'href', string> &
  Record<'children', ReactNode> &
  Partial<Record<'detail' | 'className', string>> &
  Partial<Record<'tone', 'negative'>> &
  Partial<Record<'isHero', boolean>>;

const LINKED_VALUE_CLASS =
  'font-display text-lg leading-snug font-semibold tracking-[-0.015em] tabular-nums sm:text-2xl';

const NON_BREAKING_SPACE = '\u00a0';

export const LinkedMetric: FC<LinkedMetricProps> = ({
  label,
  href,
  detail,
  tone,
  isHero = false,
  className,
  children
}) => (
  <Link
    href={href}
    className={cn(
      'group -mx-2 block rounded-xl px-2 py-1.5 outline-hidden transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-focus',
      isHero && 'space-y-1.5',
      className
    )}
  >
    <p className="text-sm text-muted-foreground transition-colors group-hover:text-foreground">
      {label}

      <span className="whitespace-nowrap">
        {NON_BREAKING_SPACE}

        <ArrowUpRight
          size={14}
          aria-hidden="true"
          className="inline align-[-0.125em] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      </span>
    </p>

    <p
      className={cn(
        'wrap-break-word',
        isHero ? HERO_VALUE_CLASS : LINKED_VALUE_CLASS,
        tone === 'negative' && 'text-negative'
      )}
    >
      {children}
    </p>

    {detail !== undefined && (
      <p className="text-xs text-pretty text-muted-foreground">{detail}</p>
    )}
  </Link>
);
