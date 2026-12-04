import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { registerIntegrationHooks } from '@/test/IntegrationHooks';

import { EconomicSeriesRepository } from './EconomicSeriesRepository';

const economicSeriesRepository = EconomicSeriesRepository.getInstance();

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('economic series repository', () => {
  registerIntegrationHooks();

  it('monotonically preserves the max fetchedThrough, checkedAt and latest source across out-of-order updates', async () => {
    await economicSeriesRepository.recordSync({
      series: 'CDI',
      source: 'bcb-sgs',
      fetchedThrough: day('2026-12-03'),
      checkedAt: new Date('2026-12-04T02:00:00.000Z')
    });

    await economicSeriesRepository.recordSync({
      series: 'CDI',
      source: 'older-source',
      fetchedThrough: day('2026-12-01'),
      checkedAt: new Date('2026-12-04T01:00:00.000Z')
    });

    const afterOlder = await economicSeriesRepository.getSync('CDI');

    assert.ok(afterOlder);
    assert.equal(
      afterOlder.fetchedThrough.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
    assert.equal(
      afterOlder.checkedAt.toISOString(),
      '2026-12-04T02:00:00.000Z'
    );
    assert.equal(afterOlder.source, 'bcb-sgs');

    await economicSeriesRepository.recordSync({
      series: 'CDI',
      source: 'newer-source',
      fetchedThrough: day('2026-12-03'),
      checkedAt: new Date('2026-12-04T03:30:00.000Z')
    });

    const afterEqual = await economicSeriesRepository.getSync('CDI');

    assert.ok(afterEqual);
    assert.equal(
      afterEqual.fetchedThrough.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
    assert.equal(
      afterEqual.checkedAt.toISOString(),
      '2026-12-04T03:30:00.000Z'
    );
    assert.equal(afterEqual.source, 'newer-source');
  });

  it('converges to max fetchedThrough and checkedAt under concurrent recordSync calls', async () => {
    const writes = [
      {
        series: 'SELIC' as const,
        source: 'src-1',
        fetchedThrough: day('2026-11-28'),
        checkedAt: new Date('2026-12-04T01:00:00.000Z')
      },
      {
        series: 'SELIC' as const,
        source: 'src-max-through',
        fetchedThrough: day('2026-12-03'),
        checkedAt: new Date('2026-12-04T02:00:00.000Z')
      },
      {
        series: 'SELIC' as const,
        source: 'src-max-checked',
        fetchedThrough: day('2026-12-01'),
        checkedAt: new Date('2026-12-04T04:00:00.000Z')
      },
      {
        series: 'SELIC' as const,
        source: 'src-2',
        fetchedThrough: day('2026-11-30'),
        checkedAt: new Date('2026-12-04T03:00:00.000Z')
      }
    ];

    await Promise.all(
      writes.map((write) => economicSeriesRepository.recordSync(write))
    );

    const synced = await economicSeriesRepository.getSync('SELIC');

    assert.ok(synced);
    assert.equal(
      synced.fetchedThrough.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
    assert.equal(synced.checkedAt.toISOString(), '2026-12-04T04:00:00.000Z');
    assert.equal(synced.source, 'src-max-through');
  });
});
