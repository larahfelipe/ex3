import type {
  Maybe,
  Pagination,
  WithId,
  WithMessage,
  WithTimestamps
} from '@/types';

export type PortfolioProperties = {
  name: string;
  baseCurrency: string;
};

export type PortfolioColor =
  | 'orange'
  | 'sky'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'teal'
  | 'indigo'
  | 'lime'
  | 'fuchsia';

export type PortfolioSettings = {
  description: Maybe<string>;
  color: Maybe<PortfolioColor>;
  hideClosedPositions: boolean;
  includeInConsolidated: boolean;
  benchmark: Maybe<string>;
};

export type Portfolio = WithId &
  WithTimestamps &
  PortfolioProperties &
  PortfolioSettings &
  Record<'isMain', boolean>;

export type GetPortfoliosRequestParams = {
  page?: number;
  limit?: number;
};

export type GetPortfoliosResponseData = {
  portfolios: Array<Portfolio>;
  pagination: Pagination;
};

export type CreatePortfolioRequestPayload = PortfolioProperties &
  Partial<PortfolioSettings & Pick<Portfolio, 'isMain'>>;

export type CreatePortfolioResponseData = WithMessage &
  Record<'portfolio', Portfolio>;

export type UpdatePortfolioRequestPayload = Record<
  'portfolioId',
  Portfolio['id']
> &
  Partial<PortfolioProperties & PortfolioSettings & Record<'isMain', true>>;

export type UpdatePortfolioResponseData = WithMessage &
  Record<'portfolio', Portfolio>;

export type GetPortfolioResponseData = Portfolio;

export type DeletePortfolioResponseData = WithMessage &
  Record<'newMainPortfolio', Maybe<Pick<Portfolio, 'id' | 'name'>>>;

export type ReorderPortfoliosRequestPayload = Record<
  'portfolioIds',
  ReadonlyArray<Portfolio['id']>
>;

export type ReorderPortfoliosResponseData = WithMessage;
