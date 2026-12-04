import type { EconomicSeriesPoint as EconomicSeriesPointRow } from '@prisma/client';

import type { ObservedEconomicPoint } from '@/domain/EconomicDataProvider';
import type { PriceRange } from '@/domain/MarketDataProvider';
import type { EconomicIndex, EconomicSeriesPoint } from '@/domain/models';
import { startOfDayInUtc } from '@/domain/PriceHistory';

import { PrismaClient } from './PrismaClient';

const toPoint = ({
  value,
  ...row
}: EconomicSeriesPointRow): EconomicSeriesPoint => ({
  ...row,
  value: value.toFixed()
});

export class EconomicSeriesRepository {
  private static INSTANCE: EconomicSeriesRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!EconomicSeriesRepository.INSTANCE)
      EconomicSeriesRepository.INSTANCE = new EconomicSeriesRepository();

    return EconomicSeriesRepository.INSTANCE;
  }

  async recordPoints(params: EconomicSeriesRepository.RecordParams) {
    const { series, points } = params;

    if (points.length === 0) return 0;

    const { count } = await this.prismaClient.economicSeriesPoint.createMany({
      data: points.map(({ date, value, source }) => ({
        series,
        date: startOfDayInUtc(date),
        value,
        source
      })),
      skipDuplicates: true
    });

    return count;
  }

  async getPoints(params: EconomicSeriesRepository.GetParams) {
    const { series, from, to } = params;

    const rows = await this.prismaClient.economicSeriesPoint.findMany({
      where: { series, date: { gte: from, lt: to } },
      orderBy: { date: 'asc' }
    });

    return rows.map(toPoint);
  }

  async getSync(
    series: EconomicIndex
  ): Promise<EconomicSeriesRepository.SyncRecord | null> {
    return this.prismaClient.economicSeriesSync.findUnique({
      where: { series },
      select: {
        series: true,
        source: true,
        fetchedThrough: true,
        checkedAt: true
      }
    });
  }

  async recordSync(params: EconomicSeriesRepository.RecordSyncParams) {
    const { series, source, fetchedThrough, checkedAt } = params;
    const normalizedThrough = startOfDayInUtc(fetchedThrough);

    await this.prismaClient.$executeRaw`
      INSERT INTO "economic_series_sync" ("series", "source", "fetchedThrough", "checkedAt", "updatedAt")
      VALUES (${series}::"EconomicIndex", ${source}, ${normalizedThrough}::date, ${checkedAt}, NOW())
      ON CONFLICT ("series") DO UPDATE SET
        "source" = CASE
          WHEN EXCLUDED."fetchedThrough" >= "economic_series_sync"."fetchedThrough" THEN EXCLUDED."source"
          ELSE "economic_series_sync"."source"
        END,
        "fetchedThrough" = GREATEST("economic_series_sync"."fetchedThrough", EXCLUDED."fetchedThrough"),
        "checkedAt" = GREATEST("economic_series_sync"."checkedAt", EXCLUDED."checkedAt"),
        "updatedAt" = NOW()
    `;
  }
}

namespace EconomicSeriesRepository {
  export type RecordParams = Record<'series', EconomicIndex> &
    Record<'points', ReadonlyArray<ObservedEconomicPoint>>;
  export type GetParams = Record<'series', EconomicIndex> & PriceRange;
  export type SyncRecord = {
    series: EconomicIndex;
    source: string;
    fetchedThrough: Date;
    checkedAt: Date;
  };
  export type RecordSyncParams = SyncRecord;
}
