import { z } from 'zod';

import { InstrumentLimits } from '@/config/Constants';
import {
  ECONOMIC_BENCHMARK_PREFIX,
  parseExplicitEconomicBenchmark
} from '@/domain/EconomicBenchmarks';

export const BenchmarkSymbolSchema = z
  .string()
  .trim()
  .min(1, 'Asset symbol must have at least 1 character')
  .transform((value) => {
    const economic = parseExplicitEconomicBenchmark(value);

    return economic !== null
      ? `${ECONOMIC_BENCHMARK_PREFIX}${economic}`
      : value.toUpperCase();
  })
  .refine(
    (value) =>
      parseExplicitEconomicBenchmark(value) !== null ||
      (!value.toLowerCase().startsWith(ECONOMIC_BENCHMARK_PREFIX) &&
        value.length <= InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH),
    {
      error: `Benchmark must be a symbol of at most ${InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH} characters or a supported economic series`
    }
  );
