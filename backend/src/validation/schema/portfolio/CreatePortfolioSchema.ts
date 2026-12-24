import { z } from 'zod';

import {
  PORTFOLIO_COLORS,
  PORTFOLIO_DESCRIPTION_MAX_LENGTH
} from '@/domain/models';
import { normalizePortfolioName } from '@/domain/PortfolioName';

import { boundedTextSchema } from '../BoundedTextSchema';
import { currencyCodeSchema } from '../CurrencyCodeSchema';
import { BenchmarkSymbolSchema } from './BenchmarkSymbolSchema';

const NAME_MAX_LENGTH = 60;

export const PortfolioNameSchema = z
  .string()
  .transform(normalizePortfolioName)
  .pipe(boundedTextSchema('Portfolio name', NAME_MAX_LENGTH));

export const PortfolioDescriptionSchema = boundedTextSchema(
  'Portfolio description',
  PORTFOLIO_DESCRIPTION_MAX_LENGTH
).nullable();

export const PortfolioColorSchema = z
  .enum(
    PORTFOLIO_COLORS,
    `Portfolio color must be one of ${PORTFOLIO_COLORS.join(', ')}`
  )
  .nullable();

export const PortfolioBenchmarkSchema = BenchmarkSymbolSchema.nullable();

export const PortfolioBaseCurrencySchema = currencyCodeSchema(
  'Portfolio base currency'
);

export const CreatePortfolioSchema = z.object({
  name: PortfolioNameSchema,
  baseCurrency: PortfolioBaseCurrencySchema,
  description: PortfolioDescriptionSchema.default(null),
  color: PortfolioColorSchema.default(null),
  hideClosedPositions: z.boolean().default(false),
  includeInConsolidated: z.boolean().default(true),
  benchmark: PortfolioBenchmarkSchema.default(null),
  isMain: z.boolean().default(false)
});
