'use client';

import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { PortfolioAllocation } from '@/app/api/v1/portfolio';
import { Money, Percentage } from '@/components/financial';
import { SectionHeader } from '@/components/section-header';
import {
  Card,
  CardContent,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';

type MergedAssetsCardProps = {
  assets: PortfolioAllocation['byAsset'];
  baseCurrency: string;
};

export const MergedAssetsCard: FC<MergedAssetsCardProps> = ({
  assets,
  baseCurrency
}) => {
  const t = useTranslations('investments');

  if (assets.length === 0) return null;

  return (
    <Card className="min-w-0">
      <SectionHeader
        id="consolidated-merged-assets"
        title={t('consolidated.mergedAssetsTitle')}
      />

      <CardContent className="min-w-0">
        <Table label={t('consolidated.mergedAssetsTitle')}>
          <TableCaption className="sr-only">
            {t('consolidated.mergedAssetsTitle')}
          </TableCaption>

          <TableHeader>
            <TableRow>
              <TableHead>{t('metrics.asset')}</TableHead>

              <TableHead className="text-right">{t('metrics.share')}</TableHead>

              <TableHead className="text-right">
                {t('metrics.marketValue')}
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {assets.map((asset) => (
              <TableRow key={asset.symbol}>
                <TableRowHeader>
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium">{asset.symbol}</span>

                    <span className="text-xs text-muted-foreground">
                      {asset.name}
                    </span>
                  </div>
                </TableRowHeader>

                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  <Percentage value={asset.allocation} />
                </TableCell>

                <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                  <Money value={asset.marketValue} currency={baseCurrency} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
