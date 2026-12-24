import type { FC } from 'react';

import {
  Ellipsis,
  EyeOff,
  Layers,
  Settings2,
  Star,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { APP_ROUTES, STATUS_TONES } from '@/common/constants';
import {
  PortfolioColorDot,
  portfolioSwatchOf
} from '@/components/portfolio-color-dot';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@/components/ui';
import { selectActivePortfolio } from '@/hooks/use-portfolio';
import { cn } from '@/lib/utils';
import { OptimisticLink } from '@/providers/navigation-provider';

import { PortfolioSnapshot } from './portfolio-snapshot';

type PortfolioCardProps = {
  portfolio: Portfolio;
  isActive: boolean;
  isSole: boolean;
  soleNoteId: string;
  onActivate: VoidFunction;
  onConfigure: VoidFunction;
  onMakeMain: VoidFunction;
  onDelete: VoidFunction;
};

const CHIP_CLASS = cn(
  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
  STATUS_TONES.inactive
);

export const PortfolioCard: FC<PortfolioCardProps> = ({
  portfolio,
  isActive,
  isSole,
  soleNoteId,
  onActivate,
  onConfigure,
  onMakeMain,
  onDelete
}) => {
  const t = useTranslations('portfolios');
  const tActions = useTranslations('common.actions');

  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface text-surface-foreground shadow-surface">
      <span
        aria-hidden="true"
        className={cn(
          'h-1 shrink-0',
          portfolioSwatchOf(portfolio.color) ?? 'bg-border'
        )}
      />

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold wrap-anywhere">
              <PortfolioColorDot color={portfolio.color} />

              <OptimisticLink
                href={APP_ROUTES.Protected.Overview}
                onClick={() => {
                  if (!isActive && !selectActivePortfolio(portfolio.id))
                    toast.error(t('storageBlocked'));
                }}
                className="rounded-sm underline-offset-4 ring-offset-background hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
              >
                {portfolio.name}
              </OptimisticLink>

              {portfolio.isMain && (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  <Star aria-hidden="true" className="size-3 fill-current" />

                  {t('main')}
                </span>
              )}

              {isActive && (
                <span
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-xs font-medium',
                    STATUS_TONES.success
                  )}
                >
                  {t('active')}
                </span>
              )}
            </h3>

            {portfolio.description !== null && (
              <p className="line-clamp-2 text-sm text-pretty text-muted-foreground wrap-anywhere">
                {portfolio.description}
              </p>
            )}
          </div>

          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="-mt-1 -mr-1 shrink-0"
                    aria-label={t('actionsFor', { name: portfolio.name })}
                  >
                    <Ellipsis aria-hidden="true" className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>

              <TooltipContent>{t('actions')}</TooltipContent>
            </Tooltip>

            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onSelect={onConfigure}>
                <Settings2
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />

                {tActions('settings')}
              </DropdownMenuItem>

              {!portfolio.isMain && (
                <DropdownMenuItem onSelect={onMakeMain}>
                  <Star
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />

                  {t('makeMain')}
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator />

              <DropdownMenuItem
                disabled={isSole}
                aria-describedby={isSole ? soleNoteId : undefined}
                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                onSelect={onDelete}
              >
                <Trash2 aria-hidden="true" className="size-4" />

                {tActions('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <PortfolioSnapshot portfolio={portfolio} />

        <ul
          aria-label={t('settingsSummary', { name: portfolio.name })}
          className="flex flex-wrap gap-1.5"
        >
          <li className={CHIP_CLASS}>
            {t('baseCurrency', { currency: portfolio.baseCurrency })}
          </li>

          {portfolio.hideClosedPositions && (
            <li className={CHIP_CLASS}>
              <EyeOff aria-hidden="true" className="size-3" />

              {t('closedHidden')}
            </li>
          )}

          {!portfolio.includeInConsolidated && (
            <li className={CHIP_CLASS}>
              <Layers aria-hidden="true" className="size-3" />

              {t('outsideConsolidation')}
            </li>
          )}
        </ul>

        <div className="mt-auto border-t pt-3">
          {isActive ? (
            <p className="text-sm text-muted-foreground">{t('activeHint')}</p>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              className="w-full sm:w-auto"
              aria-label={t('useNamed', { name: portfolio.name })}
              onClick={onActivate}
            >
              {t('use')}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
};
