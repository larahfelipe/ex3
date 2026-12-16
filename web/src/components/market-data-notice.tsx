import type { FC } from 'react';

import Link from 'next/link';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  MarketDataGapReason,
  MarketDataStatus
} from '@/app/api/v1/portfolio';
import { assetDetailRoute } from '@/common/constants';
import { useFormat } from '@/i18n/format';
import { isMarketDataDegraded, isValuationIncomplete } from '@/lib/market-data';

type MarketDataNoticeProps = Record<'marketData', MarketDataStatus> &
  Record<'heldPositionCount', number> &
  Record<'baseCurrency', string> &
  Partial<Record<'linkSymbols', boolean>>;

const GAP_REASONS: MarketDataGapReason[] = ['unavailable', 'not-found'];

const SYMBOL_LINK_CLASS =
  'rounded-sm font-medium underline underline-offset-4 ring-offset-background hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2';

export const MarketDataNotice: FC<MarketDataNoticeProps> = ({
  marketData,
  heldPositionCount,
  baseCurrency,
  linkSymbols = true
}) => {
  const t = useTranslations('investments.overview.value.marketData');
  const { formatList } = useFormat();

  if (!isMarketDataDegraded(marketData)) return null;

  const {
    valuedPositionCount,
    missingQuotes,
    missingRates,
    isFallback,
    isStale
  } = marketData;
  const isIncomplete = isValuationIncomplete(marketData);

  return (
    <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm">
      <TriangleAlert
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-warning"
      />

      <div className="min-w-0 flex-1 space-y-2">
        {isIncomplete && (
          <p className="font-medium">
            {valuedPositionCount < heldPositionCount
              ? t('incomplete', {
                  valued: valuedPositionCount,
                  held: heldPositionCount,
                  currency: baseCurrency
                })
              : t('costUnconverted', { currency: baseCurrency })}
          </p>
        )}

        <ul className="space-y-1.5">
          {GAP_REASONS.map((reason) => {
            const symbols = missingQuotes
              .filter((quote) => quote.reason === reason)
              .map(({ symbol }) => symbol);

            return (
              symbols.length > 0 && (
                <li key={`quotes-${reason}`}>
                  {t.rich(`missingQuotes.${reason}`, {
                    count: symbols.length,
                    symbols: () =>
                      symbols.map((symbol, index) => (
                        <span key={symbol}>
                          {index > 0 && ', '}

                          {linkSymbols ? (
                            <Link
                              href={assetDetailRoute(symbol)}
                              className={SYMBOL_LINK_CLASS}
                            >
                              {symbol}
                            </Link>
                          ) : (
                            <strong className="font-medium">{symbol}</strong>
                          )}
                        </span>
                      ))
                  })}
                </li>
              )
            );
          })}

          {GAP_REASONS.map((reason) => {
            const currencies = missingRates
              .filter((rate) => rate.reason === reason)
              .map(({ currency }) => currency);

            return (
              currencies.length > 0 && (
                <li key={`rates-${reason}`}>
                  {t(`missingRates.${reason}`, {
                    count: currencies.length,
                    currencies: formatList(currencies),
                    currency: baseCurrency
                  })}
                </li>
              )
            );
          })}

          {isFallback && <li>{t('fallback')}</li>}

          {isStale && <li>{t('stale')}</li>}
        </ul>
      </div>
    </div>
  );
};
