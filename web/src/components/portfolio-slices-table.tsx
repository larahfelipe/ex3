'use client';

import type { FC } from 'react';

import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { ConsolidatedPortfolioSlice } from '@/app/api/v1/portfolio';
import { APP_ROUTES, LIST_SEPARATOR } from '@/common/constants';
import { Money, Percentage, ProfitLoss } from '@/components/financial';
import { PortfolioColorDot } from '@/components/portfolio-color-dot';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import { selectActivePortfolio } from '@/hooks/use-portfolio';
import { OptimisticLink } from '@/providers/navigation-provider';

type PortfolioSlicesTableProps = {
  label: string;
  slices: ReadonlyArray<ConsolidatedPortfolioSlice>;
  currency: string;
  columns: {
    portfolio: string;
    share: string;
    value: string;
    profitLoss: string;
  };
};

export const PortfolioSlicesTable: FC<PortfolioSlicesTableProps> = ({
  label,
  slices,
  currency,
  columns
}) => {
  const tConsolidated = useTranslations('investments.consolidated');
  const tPortfolios = useTranslations('portfolios');

  return (
    <Table label={label}>
      <TableCaption className="sr-only">{label}</TableCaption>

      <TableHeader>
        <TableRow>
          <TableHead>{columns.portfolio}</TableHead>

          <TableHead className="text-right max-sm:hidden">
            {columns.share}
          </TableHead>

          <TableHead className="text-right">{columns.value}</TableHead>

          <TableHead className="text-right max-sm:hidden">
            {columns.profitLoss}
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {slices.map((slice) => (
          <TableRow key={slice.id}>
            <TableRowHeader>
              <div className="flex min-w-0 flex-col items-start gap-0.5">
                <span className="flex max-w-full items-center gap-2">
                  <PortfolioColorDot color={slice.color} />

                  <OptimisticLink
                    href={APP_ROUTES.Protected.Overview}
                    onClick={() => {
                      if (!selectActivePortfolio(slice.id))
                        toast.error(tPortfolios('storageBlocked'));
                    }}
                    className="min-w-0 rounded-sm font-medium wrap-anywhere underline-offset-4 ring-offset-background hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                  >
                    {slice.name}
                  </OptimisticLink>
                </span>

                <span className="text-xs text-muted-foreground">
                  {tConsolidated('portfolioMeta', {
                    currency: slice.baseCurrency,
                    count: slice.heldPositionCount
                  })}

                  {slice.allocation !== undefined && (
                    <span className="tabular-nums sm:hidden">
                      {LIST_SEPARATOR}

                      <Percentage value={slice.allocation} />
                    </span>
                  )}
                </span>
              </div>
            </TableRowHeader>

            <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
              <Percentage value={slice.allocation} />
            </TableCell>

            <TableCell className="text-right tabular-nums">
              <div className="flex flex-col items-end gap-0.5">
                <span className="font-medium whitespace-nowrap">
                  <Money value={slice.totalValue} currency={currency} />
                </span>

                <span className="text-xs sm:hidden">
                  <ProfitLoss
                    value={slice.profitLoss}
                    percent={slice.profitLossPercent}
                    currency={currency}
                  />
                </span>
              </div>
            </TableCell>

            <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
              <ProfitLoss
                stacked
                value={slice.profitLoss}
                percent={slice.profitLossPercent}
                currency={currency}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
