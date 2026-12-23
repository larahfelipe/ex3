import { memo, type FC } from 'react';

import Link from 'next/link';

import {
  ArrowUpRight,
  Ellipsis,
  Plus,
  Trash2,
  TriangleAlert
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { FixedIncomeCurveStatus } from '@/app/api/v1/assets';
import type { PortfolioPosition } from '@/app/api/v1/portfolio';
import {
  assetDetailRoute,
  LIST_SEPARATOR,
  STATUS_TONES
} from '@/common/constants';
import {
  Money,
  Percentage,
  Price,
  ProfitLoss,
  Quantity
} from '@/components/financial';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  TableCell,
  TableRow,
  TableRowHeader,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TruncatedText
} from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { curveStatusNoticesOf } from '@/lib/fixed-income-curve';
import { cn } from '@/lib/utils';

type PositionRowProps = Record<'position', PortfolioPosition> &
  Record<'onAddTransaction' | 'onDeleteAsset', (symbol: string) => void>;

export const COLUMN_VISIBILITY = {
  quantity: 'max-xl:hidden',
  averageCost: 'max-xl:hidden',
  price: 'max-lg:hidden',
  allocation: 'max-md:hidden',
  profitLoss: 'max-sm:hidden'
} as const;

const CurveStatusBadge: FC<Record<'status', FixedIncomeCurveStatus>> = ({
  status
}) => {
  const t = useTranslations('investments.asset.fixedIncome.curveStatus');
  const format = useFormat();
  const notices = curveStatusNoticesOf(status, t, format);

  if (notices.length === 0) return null;

  const badgeLabel = status.isPartial ? t('partialBadge') : t('estimatedBadge');

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'relative z-10 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-1.5 py-0.5 text-[0.6875rem] leading-none font-medium ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
            STATUS_TONES.warning
          )}
        >
          <TriangleAlert aria-hidden="true" className="size-3" />

          {badgeLabel}
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="max-w-72 space-y-1 p-3 text-xs">
        {notices.map((notice) => (
          <p key={notice}>{notice}</p>
        ))}
      </PopoverContent>
    </Popover>
  );
};

const Holding: FC<
  Record<'position', PortfolioPosition> &
    Partial<Record<'shareClassName', string>>
> = ({ position, shareClassName }) => {
  const t = useTranslations('investments');

  return (
    <>
      {t.rich('positions.held', {
        quantity: () => <Quantity value={position.quantity} />
      })}

      {position.allocation !== undefined && (
        <span className={shareClassName}>
          {LIST_SEPARATOR}

          <Percentage value={position.allocation} />
        </span>
      )}
    </>
  );
};

const PositionRowBase: FC<PositionRowProps> = ({
  position,
  onAddTransaction,
  onDeleteAsset
}) => {
  const t = useTranslations('investments');

  return (
    <TableRow>
      <TableRowHeader className="relative py-3">
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={assetDetailRoute(position.symbol)}
              className="rounded-sm font-semibold ring-offset-background after:absolute after:inset-0 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
            >
              {position.symbol}
            </Link>

            {position.fixedIncomeCurveStatus !== undefined && (
              <CurveStatusBadge status={position.fixedIncomeCurveStatus} />
            )}
          </div>

          <TruncatedText className="line-clamp-1 max-w-56 text-xs text-muted-foreground data-truncated:relative data-truncated:z-10">
            {position.name}
          </TruncatedText>

          <span className="text-xs text-muted-foreground tabular-nums sm:hidden">
            <Holding position={position} />
          </span>
        </div>
      </TableRowHeader>

      <TableCell
        className={cn(
          'whitespace-nowrap text-right tabular-nums',
          COLUMN_VISIBILITY.quantity
        )}
      >
        <Quantity value={position.quantity} />
      </TableCell>

      <TableCell
        className={cn(
          'whitespace-nowrap text-right tabular-nums',
          COLUMN_VISIBILITY.averageCost
        )}
      >
        <Price
          sensitive
          value={position.averageCost}
          currency={position.baseCurrency}
        />
      </TableCell>

      <TableCell
        className={cn('text-right tabular-nums', COLUMN_VISIBILITY.price)}
      >
        <div className="flex flex-col items-end gap-0.5 whitespace-nowrap">
          <Price
            value={position.marketPrice}
            currency={position.baseCurrency}
          />

          <span className="text-xs text-muted-foreground xl:hidden">
            {t.rich('positions.averageCostOf', {
              price: () => (
                <Price
                  sensitive
                  value={position.averageCost}
                  currency={position.baseCurrency}
                />
              )
            })}
          </span>
        </div>
      </TableCell>

      <TableCell className="text-right tabular-nums">
        <div className="flex flex-col items-end gap-0.5 whitespace-nowrap">
          <span className="font-medium">
            <Money
              value={position.marketValue}
              currency={position.baseCurrency}
            />
          </span>

          <span className="text-xs sm:hidden">
            <ProfitLoss
              value={position.profitLoss}
              percent={position.profitLossPercent}
              currency={position.baseCurrency}
            />
          </span>

          <span className="text-xs text-muted-foreground max-sm:hidden xl:hidden">
            <Holding position={position} shareClassName="md:hidden" />
          </span>
        </div>
      </TableCell>

      <TableCell
        className={cn('text-right tabular-nums', COLUMN_VISIBILITY.allocation)}
      >
        <Percentage value={position.allocation} />
      </TableCell>

      <TableCell
        className={cn(
          'whitespace-nowrap text-right tabular-nums',
          COLUMN_VISIBILITY.profitLoss
        )}
      >
        <ProfitLoss
          value={position.profitLoss}
          percent={position.profitLossPercent}
          currency={position.baseCurrency}
        />
      </TableCell>

      <TableCell className="pr-0 pl-1 text-right sm:px-2">
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('positions.actionsFor', {
                    symbol: position.symbol
                  })}
                >
                  <Ellipsis aria-hidden="true" className="size-4" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>

            <TooltipContent>{t('positions.actions')}</TooltipContent>
          </Tooltip>

          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem asChild>
              <Link href={assetDetailRoute(position.symbol)}>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />

                {t('positions.viewDetails')}
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem
              onSelect={() => onAddTransaction(position.symbol)}
            >
              <Plus
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />

              {t('positions.newTransaction')}
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
              onSelect={() => onDeleteAsset(position.symbol)}
            >
              <Trash2 aria-hidden="true" className="size-4" />

              {t('positions.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
};

export const PositionRow = memo(PositionRowBase);
