import type { ConsolidatedPortfolioSummary } from './ConsolidatedPortfolio';
import { decimalOf, ZERO } from './FinanceMoney';
import type { QuoteLookup } from './MarketDataProvider';
import type { ExpenseKind } from './models';
import { truncateToColumnScale, ValuationDecimal } from './PositionValuation';

export type OpenLiabilityRow = {
  amount: string;
  settledAmount: string;
  currency: string;
  dueDate: Date;
  kind: ExpenseKind;
  creditCardId: string | null;
};

export type LiabilityBucket = {
  amount: string;
  count: number;
};

export type NetWorthSnapshot = {
  currency: string;
  netWorth: string | null;
  isComplete: boolean;
  assets: {
    total: string | null;
    invested: string | null;
    profitLoss: string | null;
    heldPositionCount: number;
    portfolioCount: number;
    missingQuoteCount: number;
    byPortfolio: ConsolidatedPortfolioSummary['byPortfolio'];
  };
  liabilities: {
    total: string;
    count: number;
    unpricedCount: number;
    unpricedCurrencies: Array<string>;
    overdue: LiabilityBucket;
    creditCards: LiabilityBucket;
    byKind: {
      oneTime: LiabilityBucket;
      installments: LiabilityBucket;
      recurring: LiabilityBucket;
    };
  };
};

const convertToCurrency = (
  amount: ReturnType<typeof decimalOf>,
  fromCurrency: string,
  targetCurrency: string,
  exchangeRates: ReadonlyMap<string, QuoteLookup>
) => {
  if (fromCurrency === targetCurrency) return amount;

  const lookup = exchangeRates.get(fromCurrency);

  if (lookup?.outcome !== 'quoted') return null;

  return truncateToColumnScale(
    new ValuationDecimal(amount.toFixed()).mul(lookup.quote.price)
  );
};

export const calculateNetWorth = (params: {
  currency: string;
  consolidated: ConsolidatedPortfolioSummary;
  liabilities: ReadonlyArray<OpenLiabilityRow>;
  exchangeRates: ReadonlyMap<string, QuoteLookup>;
  today: Date;
}): NetWorthSnapshot => {
  const { currency, consolidated, liabilities, exchangeRates, today } = params;

  let totalLiabilities = ZERO;
  let overdueAmount = ZERO;
  let overdueCount = 0;
  let creditCardAmount = ZERO;
  let creditCardCount = 0;
  let oneTimeAmount = ZERO;
  let oneTimeCount = 0;
  let installmentAmount = ZERO;
  let installmentCount = 0;
  let recurringAmount = ZERO;
  let recurringCount = 0;
  let unpricedCount = 0;
  const unpricedCurrencies = new Set<string>();

  for (const liability of liabilities) {
    const outstanding = decimalOf(liability.amount).sub(
      decimalOf(liability.settledAmount)
    );

    if (outstanding.lte(ZERO)) continue;

    const converted = convertToCurrency(
      outstanding,
      liability.currency,
      currency,
      exchangeRates
    );

    if (converted === null) {
      unpricedCount += 1;
      unpricedCurrencies.add(liability.currency);
      continue;
    }

    totalLiabilities = totalLiabilities.add(converted);

    if (liability.dueDate.getTime() < today.getTime()) {
      overdueAmount = overdueAmount.add(converted);
      overdueCount += 1;
    }

    if (liability.creditCardId !== null) {
      creditCardAmount = creditCardAmount.add(converted);
      creditCardCount += 1;
    }

    switch (liability.kind) {
      case 'ONE_TIME':
        oneTimeAmount = oneTimeAmount.add(converted);
        oneTimeCount += 1;
        break;
      case 'INSTALLMENT':
        installmentAmount = installmentAmount.add(converted);
        installmentCount += 1;
        break;
      case 'RECURRING':
        recurringAmount = recurringAmount.add(converted);
        recurringCount += 1;
        break;
    }
  }

  const assetsTotal =
    consolidated.overview.heldPositionCount === 0
      ? '0'
      : (consolidated.overview.totalValue ?? null);
  const missingQuoteCount =
    consolidated.marketData.missingQuotes.length +
    consolidated.marketData.missingRates.length;
  const netWorth =
    assetsTotal === null
      ? null
      : decimalOf(assetsTotal).sub(totalLiabilities).toFixed();

  return {
    currency,
    netWorth,
    isComplete:
      assetsTotal !== null && missingQuoteCount === 0 && unpricedCount === 0,
    assets: {
      total: assetsTotal,
      invested: consolidated.overview.investedValue ?? null,
      profitLoss: consolidated.overview.profitLoss ?? null,
      heldPositionCount: consolidated.overview.heldPositionCount,
      portfolioCount: consolidated.overview.portfolioCount,
      missingQuoteCount,
      byPortfolio: consolidated.byPortfolio
    },
    liabilities: {
      total: totalLiabilities.toFixed(),
      count: oneTimeCount + installmentCount + recurringCount + unpricedCount,
      unpricedCount,
      unpricedCurrencies: [...unpricedCurrencies].toSorted(),
      overdue: { amount: overdueAmount.toFixed(), count: overdueCount },
      creditCards: {
        amount: creditCardAmount.toFixed(),
        count: creditCardCount
      },
      byKind: {
        oneTime: { amount: oneTimeAmount.toFixed(), count: oneTimeCount },
        installments: {
          amount: installmentAmount.toFixed(),
          count: installmentCount
        },
        recurring: { amount: recurringAmount.toFixed(), count: recurringCount }
      }
    }
  };
};
