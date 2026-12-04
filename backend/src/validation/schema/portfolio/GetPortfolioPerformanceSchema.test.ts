import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GetPortfolioPerformanceSchema } from './GetPortfolioPerformanceSchema';

const PORTFOLIO_ID = '11111111-1111-4111-8111-111111111111';

describe('GetPortfolioPerformanceSchema', () => {
  it('accepts series: prefixed economic benchmarks, bare symbols, and up to 16-char fixed-income symbols', () => {
    for (const [input, expected] of [
      ['series:CDI', 'series:CDI'],
      ['SERIES:selic', 'series:SELIC'],
      ['series:ipca', 'series:IPCA'],
      ['CDI', 'CDI'],
      ['bova11', 'BOVA11'],
      ['cdbitau110cdi28a', 'CDBITAU110CDI28A']
    ] as const) {
      const parsed = GetPortfolioPerformanceSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        benchmark: input
      });

      assert.equal(parsed.success, true, input);

      if (parsed.success) assert.equal(parsed.data.benchmark, expected);
    }
  });

  it('rejects unsupported series: benchmarks, empty strings, and symbols exceeding 16 characters', () => {
    for (const benchmark of ['', '   ', 'series:UNKNOWN', 'A'.repeat(17)]) {
      const parsed = GetPortfolioPerformanceSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        benchmark
      });

      assert.equal(parsed.success, false, benchmark);
    }
  });
});
