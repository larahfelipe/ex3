import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  EconomicDataProvider,
  EconomicSeriesLookup,
  ObservedEconomicPoint
} from '@/domain/EconomicDataProvider';
import type { PriceRange } from '@/domain/MarketDataProvider';
import type { EconomicIndex, EconomicSeriesPoint } from '@/domain/models';
import { startOfDayInUtc } from '@/domain/PriceHistory';

import {
  GetEconomicSeriesService,
  type EconomicSeriesStore
} from './GetEconomicSeriesService';

type RecordPointsParams = Parameters<EconomicSeriesStore['recordPoints']>[0];
type GetPointsParams = Parameters<EconomicSeriesStore['getPoints']>[0];
type RecordSyncParams = Parameters<EconomicSeriesStore['recordSync']>[0];

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

class FakeEconomicSeriesStore implements EconomicSeriesStore {
  private readonly points: Array<EconomicSeriesPoint> = [];
  private readonly syncs = new Map<EconomicIndex, RecordSyncParams>();

  constructor(
    initialPoints: ReadonlyArray<{
      series: EconomicIndex;
      date: Date;
      value: string;
    }> = []
  ) {
    for (const point of initialPoints)
      this.points.push({
        id: `${point.series}:${point.date.toISOString()}`,
        series: point.series,
        date: startOfDayInUtc(point.date),
        value: point.value,
        source: 'fake',
        createdAt: point.date
      });
  }

  async recordPoints({ series, points }: RecordPointsParams) {
    let added = 0;

    for (const point of points) {
      const normalized = startOfDayInUtc(point.date);
      const exists = this.points.some(
        (stored) =>
          stored.series === series &&
          stored.date.getTime() === normalized.getTime()
      );

      if (!exists) {
        this.points.push({
          id: `${series}:${normalized.toISOString()}`,
          series,
          date: normalized,
          value: point.value,
          source: point.source,
          createdAt: normalized
        });
        added += 1;
      }
    }

    return added;
  }

  async getPoints({ series, from, to }: GetPointsParams) {
    return this.points
      .filter(
        (point) =>
          point.series === series &&
          point.date.getTime() >= from.getTime() &&
          point.date.getTime() < to.getTime()
      )
      .toSorted((a, b) => a.date.getTime() - b.date.getTime());
  }

  async getSync(series: EconomicIndex) {
    return this.syncs.get(series) ?? null;
  }

  async recordSync(params: RecordSyncParams) {
    const existing = this.syncs.get(params.series);
    const normalizedThrough = startOfDayInUtc(params.fetchedThrough);
    const keepsExistingThrough =
      existing !== undefined &&
      existing.fetchedThrough.getTime() > normalizedThrough.getTime();
    const fetchedThrough = keepsExistingThrough
      ? existing.fetchedThrough
      : normalizedThrough;
    const source = keepsExistingThrough ? existing.source : params.source;
    const checkedAt =
      existing !== undefined &&
      existing.checkedAt.getTime() > params.checkedAt.getTime()
        ? existing.checkedAt
        : params.checkedAt;

    this.syncs.set(params.series, {
      series: params.series,
      source,
      fetchedThrough,
      checkedAt
    });
  }
}

class CountingProvider implements EconomicDataProvider {
  readonly calls: Array<{ series: EconomicIndex; range: PriceRange }> = [];
  private readonly responder: (
    series: EconomicIndex,
    range: PriceRange
  ) => EconomicSeriesLookup;

  constructor(
    responder: (
      series: EconomicIndex,
      range: PriceRange
    ) => EconomicSeriesLookup
  ) {
    this.responder = responder;
  }

  async getSeries(series: EconomicIndex, range: PriceRange) {
    this.calls.push({ series, range });

    return this.responder(series, range);
  }
}

describe('GetEconomicSeriesService', () => {
  it('makes at most one provider call across consecutive IPCA requests with unpublished current and prior months', async () => {
    const store = new FakeEconomicSeriesStore([
      { series: 'IPCA', date: day('2026-08-01'), value: '0.4' },
      { series: 'IPCA', date: day('2026-09-01'), value: '0.5' }
    ]);
    const provider = new CountingProvider(() => ({
      outcome: 'quoted',
      points: []
    }));
    // On Nov 16, October IPCA is considered potentially publishable, while November is not.
    let currentTime = new Date('2026-11-16T12:00:00.000Z');
    const service = GetEconomicSeriesService.create(
      store,
      provider,
      () => currentTime
    );

    const first = await service.execute({
      series: 'IPCA',
      from: day('2026-08-01'),
      to: day('2026-12-01')
    });
    const second = await service.execute({
      series: 'IPCA',
      from: day('2026-08-01'),
      to: day('2026-12-01')
    });

    assert.equal(first.length, 2);
    assert.equal(second.length, 2);
    assert.equal(provider.calls.length, 1);

    // Before the 15th (e.g. Nov 10), expected latest is September (M-2), so 0 calls when Sep is stored.
    const freshProvider = new CountingProvider(() => ({
      outcome: 'quoted',
      points: []
    }));
    const earlyMonthService = GetEconomicSeriesService.create(
      new FakeEconomicSeriesStore([
        { series: 'IPCA', date: day('2026-08-01'), value: '0.4' },
        { series: 'IPCA', date: day('2026-09-01'), value: '0.5' }
      ]),
      freshProvider,
      () => new Date('2026-11-10T12:00:00.000Z')
    );

    await earlyMonthService.execute({
      series: 'IPCA',
      from: day('2026-08-01'),
      to: day('2026-12-01')
    });
    assert.equal(freshProvider.calls.length, 0);

    // After negative cache TTL expires (7 hours later), it re-checks once.
    currentTime = new Date('2026-11-16T19:00:00.000Z');
    await service.execute({
      series: 'IPCA',
      from: day('2026-08-01'),
      to: day('2026-12-01')
    });
    assert.equal(provider.calls.length, 2);
  });

  it('ignores weekends and ANBIMA holidays for CDI requests starting on a Saturday or ending over a holiday', async () => {
    const store = new FakeEconomicSeriesStore();
    const publishedCdi: Array<ObservedEconomicPoint> = [
      { date: day('2025-02-24'), value: '0.05', source: 'bcb-sgs' },
      { date: day('2025-02-25'), value: '0.05', source: 'bcb-sgs' },
      { date: day('2025-02-26'), value: '0.05', source: 'bcb-sgs' },
      { date: day('2025-02-27'), value: '0.05', source: 'bcb-sgs' },
      { date: day('2025-02-28'), value: '0.05', source: 'bcb-sgs' }
    ];
    const provider = new CountingProvider((_series, range) => ({
      outcome: 'quoted',
      points: publishedCdi.filter(
        ({ date }) =>
          date.getTime() >= range.from.getTime() &&
          date.getTime() < range.to.getTime()
      )
    }));
    const service = GetEconomicSeriesService.create(
      store,
      provider,
      () => new Date('2025-03-06T12:00:00.000Z')
    );

    // Request starts on a Saturday (Feb 22), spans Carnaval (Mar 3-4), and Mar 5 is not yet published.
    const first = await service.execute({
      series: 'CDI',
      from: day('2025-02-22'),
      to: day('2025-03-07')
    });
    const second = await service.execute({
      series: 'CDI',
      from: day('2025-02-22'),
      to: day('2025-03-07')
    });

    assert.equal(first.length, 5);
    assert.equal(second.length, 5);
    assert.equal(provider.calls.length, 1);

    // When all Brazilian business days in the range already exist, even starting on Saturday & ending over a weekend makes 0 calls.
    const prefilledStore = new FakeEconomicSeriesStore([
      { series: 'CDI', date: day('2026-01-12'), value: '0.05' },
      { series: 'CDI', date: day('2026-01-13'), value: '0.05' },
      { series: 'CDI', date: day('2026-01-14'), value: '0.05' }
    ]);
    const zeroCallProvider = new CountingProvider(() => ({
      outcome: 'quoted',
      points: []
    }));
    const prefilledService = GetEconomicSeriesService.create(
      prefilledStore,
      zeroCallProvider,
      () => new Date('2026-01-15T12:00:00.000Z')
    );

    const points = await prefilledService.execute({
      series: 'CDI',
      from: day('2026-01-10'),
      to: day('2026-01-18')
    });

    assert.equal(points.length, 3);
    assert.equal(zeroCallProvider.calls.length, 0);
  });

  it('persists newer points without advancing sync watermark when an older range is unavailable and retries it next call', async () => {
    const store = new FakeEconomicSeriesStore([
      { series: 'CDI', date: day('2026-01-14'), value: '0.05' }
    ]);
    let olderAvailable = false;
    const provider = new CountingProvider((_series, range) => {
      if (range.from.getTime() === day('2026-01-12').getTime()) {
        if (!olderAvailable) return { outcome: 'unavailable' };

        return {
          outcome: 'quoted',
          points: [
            { date: day('2026-01-12'), value: '0.05', source: 'bcb-sgs' },
            { date: day('2026-01-13'), value: '0.05', source: 'bcb-sgs' }
          ]
        };
      }

      return {
        outcome: 'quoted',
        points: [
          { date: day('2026-01-15'), value: '0.05', source: 'bcb-sgs' },
          { date: day('2026-01-16'), value: '0.05', source: 'bcb-sgs' }
        ]
      };
    });
    const service = GetEconomicSeriesService.create(
      store,
      provider,
      () => new Date('2026-01-19T12:00:00.000Z')
    );

    const first = await service.execute({
      series: 'CDI',
      from: day('2026-01-12'),
      to: day('2026-01-17')
    });

    assert.deepEqual(
      first.map(({ date }) => date.toISOString()),
      [
        '2026-01-14T00:00:00.000Z',
        '2026-01-15T00:00:00.000Z',
        '2026-01-16T00:00:00.000Z'
      ]
    );
    assert.equal(await store.getSync('CDI'), null);
    assert.equal(provider.calls.length, 2);

    olderAvailable = true;
    const second = await service.execute({
      series: 'CDI',
      from: day('2026-01-12'),
      to: day('2026-01-17')
    });

    assert.equal(provider.calls.length, 3);
    assert.deepEqual(provider.calls[2].range, {
      from: day('2026-01-12'),
      to: day('2026-01-14')
    });
    assert.equal(second.length, 5);
    assert.equal(
      (await store.getSync('CDI'))?.fetchedThrough.toISOString(),
      '2026-01-13T00:00:00.000Z'
    );
  });

  it('advances fetchedThrough only through the older quoted range when a newer range fails and retries the newer range next call', async () => {
    const store = new FakeEconomicSeriesStore([
      { series: 'CDI', date: day('2026-01-14'), value: '0.05' }
    ]);
    let newerAvailable = false;
    const provider = new CountingProvider((_series, range) => {
      if (range.from.getTime() === day('2026-01-12').getTime())
        return {
          outcome: 'quoted',
          points: [
            { date: day('2026-01-12'), value: '0.05', source: 'bcb-sgs' },
            { date: day('2026-01-13'), value: '0.05', source: 'bcb-sgs' }
          ]
        };

      if (!newerAvailable) return { outcome: 'unavailable' };

      return {
        outcome: 'quoted',
        points: [
          { date: day('2026-01-15'), value: '0.05', source: 'bcb-sgs' },
          { date: day('2026-01-16'), value: '0.05', source: 'bcb-sgs' }
        ]
      };
    });
    const service = GetEconomicSeriesService.create(
      store,
      provider,
      () => new Date('2026-01-19T12:00:00.000Z')
    );

    const first = await service.execute({
      series: 'CDI',
      from: day('2026-01-12'),
      to: day('2026-01-17')
    });

    assert.equal(first.length, 3);
    assert.equal(
      (await store.getSync('CDI'))?.fetchedThrough.toISOString(),
      '2026-01-13T00:00:00.000Z'
    );

    newerAvailable = true;
    const second = await service.execute({
      series: 'CDI',
      from: day('2026-01-12'),
      to: day('2026-01-17')
    });

    assert.equal(provider.calls.length, 3);
    assert.deepEqual(provider.calls[2].range, {
      from: day('2026-01-15'),
      to: day('2026-01-17')
    });
    assert.equal(second.length, 5);
    assert.equal(
      (await store.getSync('CDI'))?.fetchedThrough.toISOString(),
      '2026-01-16T00:00:00.000Z'
    );
  });

  it('does not refresh checkedAt when retrying a failed range behind existing fetchedThrough after TTL', async () => {
    const store = new FakeEconomicSeriesStore([
      { series: 'CDI', date: day('2026-01-12'), value: '0.05' },
      { series: 'CDI', date: day('2026-01-13'), value: '0.05' },
      { series: 'CDI', date: day('2026-01-14'), value: '0.05' }
    ]);
    const initialCheckedAt = new Date('2026-01-19T00:00:00.000Z');

    await store.recordSync({
      series: 'CDI',
      source: 'bcb-sgs',
      fetchedThrough: day('2026-01-16'),
      checkedAt: initialCheckedAt
    });

    let available = false;
    let currentTime = new Date('2026-01-19T07:00:00.000Z');
    const provider = new CountingProvider(() =>
      available
        ? {
            outcome: 'quoted',
            points: [
              { date: day('2026-01-15'), value: '0.05', source: 'bcb-sgs' },
              { date: day('2026-01-16'), value: '0.05', source: 'bcb-sgs' }
            ]
          }
        : { outcome: 'unavailable' }
    );
    const service = GetEconomicSeriesService.create(
      store,
      provider,
      () => currentTime
    );

    const failedRetry = await service.execute({
      series: 'CDI',
      from: day('2026-01-12'),
      to: day('2026-01-17')
    });

    assert.equal(failedRetry.length, 3);
    assert.equal(provider.calls.length, 1);
    assert.equal(
      (await store.getSync('CDI'))?.checkedAt.toISOString(),
      initialCheckedAt.toISOString()
    );

    available = true;
    currentTime = new Date('2026-01-19T07:01:00.000Z');

    const recovered = await service.execute({
      series: 'CDI',
      from: day('2026-01-12'),
      to: day('2026-01-17')
    });

    assert.equal(provider.calls.length, 2);
    assert.equal(recovered.length, 5);
    assert.equal(
      (await store.getSync('CDI'))?.checkedAt.toISOString(),
      currentTime.toISOString()
    );
  });

  it('uses America/Sao_Paulo calendar day at 23:46 BRT so expected latest CDI is Dec 2', async () => {
    const lateNightBrt = new Date('2026-12-04T02:46:00.000Z');
    const prefilledStore = new FakeEconomicSeriesStore([
      { series: 'CDI', date: day('2026-12-01'), value: '0.05' },
      { series: 'CDI', date: day('2026-12-02'), value: '0.05' }
    ]);
    const zeroCallProvider = new CountingProvider(() => ({
      outcome: 'quoted',
      points: []
    }));
    const prefilledService = GetEconomicSeriesService.create(
      prefilledStore,
      zeroCallProvider,
      () => lateNightBrt
    );

    const storedPoints = await prefilledService.execute({
      series: 'CDI',
      from: day('2026-12-01'),
      to: day('2026-12-05')
    });

    assert.equal(storedPoints.length, 2);
    assert.equal(zeroCallProvider.calls.length, 0);

    const emptyProvider = new CountingProvider(() => ({
      outcome: 'quoted',
      points: []
    }));
    const emptyService = GetEconomicSeriesService.create(
      new FakeEconomicSeriesStore(),
      emptyProvider,
      () => lateNightBrt
    );

    await emptyService.execute({
      series: 'CDI',
      from: day('2026-12-01'),
      to: day('2026-12-05')
    });

    assert.equal(emptyProvider.calls.length, 1);
    assert.deepEqual(emptyProvider.calls[0].range, {
      from: day('2026-12-01'),
      to: day('2026-12-03')
    });
  });
});
