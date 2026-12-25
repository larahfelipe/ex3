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
  TableRowHeader,
  TruncatedText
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
    <section aria-labelledby="consolidated-merged-assets" className="min-w-0">
      <Card frame="open" className="min-w-0">
        <SectionHeader
          id="consolidated-merged-assets"
          title={t('consolidated.mergedAssetsTitle')}
        />

        <CardContent className="min-w-0">
          <Table
            label={t('consolidated.mergedAssetsTitle')}
            regionClassName="max-h-[32rem]"
          >
            <TableCaption className="sr-only">
              {t('consolidated.mergedAssetsTitle')}
            </TableCaption>

            <TableHeader className="sticky top-0 z-10 bg-background">
              <TableRow>
                <TableHead>{t('metrics.asset')}</TableHead>

                <TableHead className="text-right max-sm:hidden">
                  {t('metrics.share')}
                </TableHead>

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

                      <TruncatedText className="line-clamp-1 text-xs text-muted-foreground">
                        {asset.name}
                      </TruncatedText>
                    </div>
                  </TableRowHeader>

                  <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
                    <Percentage value={asset.allocation} />
                  </TableCell>

                  <TableCell className="text-right tabular-nums">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="font-medium whitespace-nowrap">
                        <Money
                          value={asset.marketValue}
                          currency={baseCurrency}
                        />
                      </span>

                      <span className="text-xs whitespace-nowrap text-muted-foreground sm:hidden">
                        <Percentage value={asset.allocation} />
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  );
};
