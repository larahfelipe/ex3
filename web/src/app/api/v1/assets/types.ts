import type { ListingReference } from '@/app/api/v1/instruments';
import type { DecimalString, Maybe, WithId, WithMessage } from '@/types';

export type FixedIncomeIndex =
  'PREFIXED' | 'CDI_PERCENT' | 'CDI_PLUS' | 'IPCA_PLUS' | 'SELIC_PLUS';

export type FixedIncomeInstrumentType = 'BOND' | 'TREASURY' | 'CASH';

export type FixedIncomeInput = {
  name: string;
  type: FixedIncomeInstrumentType;
  currency?: string;
  indexer: FixedIncomeIndex;
  rate: DecimalString;
  issueDate: string;
  applicationDate?: Maybe<string>;
  maturityDate?: Maybe<string>;
  liquidity?: Maybe<string>;
  isTaxExempt?: boolean;
};

export type UpdateFixedIncomeInput = Partial<
  Omit<FixedIncomeInput, 'currency'>
>;

export type FixedIncomeCurveStatus = {
  lastIndexDate: Maybe<string>;
  isPartial: boolean;
  isEstimated: boolean;
};

export type FixedIncomeTaxEstimate = {
  taxRate: DecimalString;
  estimatedTax: DecimalString;
  netMarketValue: DecimalString;
  holdingDays: number;
};

export type FixedIncomeDetails = {
  indexer: FixedIncomeIndex;
  rate: DecimalString;
  issueDate: string;
  applicationDate: Maybe<string>;
  maturityDate: Maybe<string>;
  liquidity: Maybe<string>;
  isTaxExempt: boolean;
  taxEstimate?: FixedIncomeTaxEstimate;
  curveStatus?: FixedIncomeCurveStatus;
};

export type AssetProperties = {
  symbol: string;
  quantity: DecimalString;
  averageCost: DecimalString;
  investedValue: DecimalString;
  portfolioId: string;
};

export type Asset = WithId & AssetProperties;

export type CreateAssetRequestPayload = Pick<
  AssetProperties,
  'symbol' | 'portfolioId'
> & {
  listing?: ListingReference;
  fixedIncome?: FixedIncomeInput;
};

export type CreateAssetResponseData = WithMessage & Record<'asset', Asset>;

export type MigrateAssetRequestPayload = {
  symbol: string;
  newSymbol: string;
  portfolioId: string;
};

export type UpdateFixedIncomeAssetRequestPayload = {
  symbol: string;
  portfolioId: string;
  fixedIncome: UpdateFixedIncomeInput;
};

export type MigrateAssetResponseData = WithMessage;

export type DeleteAssetRequestPayload = Pick<Asset, 'symbol'>;

export type DeleteAssetResponseData = WithMessage;
