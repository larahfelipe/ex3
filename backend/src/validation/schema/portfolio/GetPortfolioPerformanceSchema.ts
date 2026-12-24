import { z } from 'zod';

import { PerformanceRanges } from '@/domain/PortfolioPerformance';

import { AssetSymbolSchema } from '../asset/AssetSymbolSchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';
import { BenchmarkSymbolSchema } from './BenchmarkSymbolSchema';

const PERFORMANCE_RANGES = Object.values(PerformanceRanges);

export const GetPortfolioPerformanceSchema = z.object({
  ...PortfolioScopeSchema.shape,
  range: z
    .enum(
      PERFORMANCE_RANGES,
      `Range must be one of ${PERFORMANCE_RANGES.join(', ')}`
    )
    .default(PerformanceRanges.ONE_YEAR),
  benchmark: BenchmarkSymbolSchema.optional(),
  symbol: AssetSymbolSchema.optional(),
  realReturn: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true')
});
