export type EconomicIndex = 'CDI' | 'SELIC' | 'IPCA';

export type EconomicSeriesPoint = {
  id: string;
  series: EconomicIndex;
  date: Date;
  value: string;
  source: string;
  createdAt: Date;
};

export type FixedIncomeIndex =
  'PREFIXED' | 'CDI_PERCENT' | 'CDI_PLUS' | 'IPCA_PLUS' | 'SELIC_PLUS';

export type FixedIncomeSpec = {
  instrumentId: string;
  indexer: FixedIncomeIndex;
  rate: string;
  issueDate: string;
  applicationDate: string | null;
  maturityDate: string | null;
  liquidity: string | null;
  isTaxExempt: boolean;
};

export type FixedIncomeCurveStatus = {
  lastIndexDate: string | null;
  isPartial: boolean;
  isEstimated: boolean;
};
