import { z } from 'zod';

import type {
  EconomicDataProvider,
  EconomicSeriesLookup,
  ObservedEconomicPoint
} from '@/domain/EconomicDataProvider';
import type { PriceRange } from '@/domain/MarketDataProvider';
import type { EconomicIndex } from '@/domain/models';
import { log, LogSeverities } from '@/infra/observability';

export const BCB_SGS_SOURCE = 'bcb-sgs';

const BCB_ORIGIN = 'https://api.bcb.gov.br';
const REQUEST_TIMEOUT_MS = 8_000;
const FAILURE_PAUSE_MS = 30_000;
const MAX_WINDOW_YEARS = 5;

const SERIES_CODES: Record<EconomicIndex, number> = {
  CDI: 12,
  SELIC: 11,
  IPCA: 433
};

const BcbRowSchema = z.object({
  data: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/),
  valor: z.string().regex(/^-?\d+(?:\.\d+)?$/)
});

const BcbResponseSchema = z.array(BcbRowSchema);

const formatBcbDay = (day: Date) => {
  const dd = String(day.getUTCDate()).padStart(2, '0');
  const mm = String(day.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(day.getUTCFullYear());

  return `${dd}/${mm}/${yyyy}`;
};

const parseBcbDay = (value: string) => {
  const [dd, mm, yyyy] = value.split('/').map(Number);

  return new Date(Date.UTC(yyyy, mm - 1, dd));
};

const splitIntoChunks = (range: PriceRange): Array<PriceRange> => {
  const chunks: Array<PriceRange> = [];
  let cursor = new Date(
    Date.UTC(
      range.from.getUTCFullYear(),
      range.from.getUTCMonth(),
      range.from.getUTCDate()
    )
  );
  const end = range.to;

  while (cursor.getTime() < end.getTime()) {
    const next = new Date(
      Date.UTC(
        cursor.getUTCFullYear() + MAX_WINDOW_YEARS,
        cursor.getUTCMonth(),
        cursor.getUTCDate()
      )
    );
    const chunkEnd = next.getTime() < end.getTime() ? next : end;

    chunks.push({ from: cursor, to: chunkEnd });
    cursor = chunkEnd;
  }

  return chunks;
};

type BcbSgsOptions = {
  fetch?: typeof globalThis.fetch;
  now?: () => number;
  enabled?: boolean;
};

export class BcbSgsProvider implements EconomicDataProvider {
  private static INSTANCE: BcbSgsProvider;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly now: () => number;
  private readonly enabled: boolean;
  private readonly inFlight = new Map<string, Promise<EconomicSeriesLookup>>();
  private pausedUntil = 0;

  private constructor(options: BcbSgsOptions = {}) {
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? (() => Date.now());
    this.enabled = options.enabled ?? process.env.NODE_ENV !== 'test';
  }

  static getInstance() {
    if (!BcbSgsProvider.INSTANCE)
      BcbSgsProvider.INSTANCE = new BcbSgsProvider();

    return BcbSgsProvider.INSTANCE;
  }

  static create(options: BcbSgsOptions) {
    return new BcbSgsProvider(options);
  }

  async getSeries(
    series: EconomicIndex,
    range: PriceRange
  ): Promise<EconomicSeriesLookup> {
    if (!this.enabled || this.now() < this.pausedUntil)
      return { outcome: 'unavailable' };

    const key = `${series}:${range.from.toISOString()}:${range.to.toISOString()}`;
    const existing = this.inFlight.get(key);

    if (existing !== undefined) return existing;

    const promise = this.fetchSeries(series, range).finally(() => {
      this.inFlight.delete(key);
    });

    this.inFlight.set(key, promise);

    return promise;
  }

  private async fetchSeries(
    series: EconomicIndex,
    range: PriceRange
  ): Promise<EconomicSeriesLookup> {
    const chunks = splitIntoChunks(range);
    const points: Array<ObservedEconomicPoint> = [];

    for (const chunk of chunks) {
      const chunkPoints = await this.fetchChunk(series, chunk);

      if (chunkPoints === null) return { outcome: 'unavailable' };

      points.push(...chunkPoints);
    }

    return { outcome: 'quoted', points };
  }

  private async fetchChunk(
    series: EconomicIndex,
    range: PriceRange
  ): Promise<Array<ObservedEconomicPoint> | null> {
    const code = SERIES_CODES[series];
    const inclusiveEnd = new Date(range.to.getTime() - 86_400_000);
    const queryEnd =
      inclusiveEnd.getTime() >= range.from.getTime()
        ? inclusiveEnd
        : range.from;
    const url = new URL(`/dados/serie/bcdata.sgs.${code}/dados`, BCB_ORIGIN);

    url.searchParams.set('formato', 'json');
    url.searchParams.set('dataInicial', formatBcbDay(range.from));
    url.searchParams.set('dataFinal', formatBcbDay(queryEnd));

    try {
      const response = await this.fetchImpl(url, {
        headers: { Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      if (!response.ok) {
        this.pause(series, `status ${response.status}`);

        return null;
      }

      const parsed = BcbResponseSchema.safeParse(await response.json());

      if (!parsed.success) {
        this.pause(series, 'invalid response format');

        return null;
      }

      return parsed.data.map(({ data, valor }) => ({
        date: parseBcbDay(data),
        value: valor,
        source: BCB_SGS_SOURCE
      }));
    } catch (error) {
      this.pause(
        series,
        error instanceof Error ? error.message : 'request failed'
      );

      return null;
    }
  }

  private pause(series: EconomicIndex, reason: string) {
    this.pausedUntil = this.now() + FAILURE_PAUSE_MS;
    log({
      severity: LogSeverities.WARNING,
      event: 'economic_series_provider_unavailable',
      series,
      reason
    });
  }
}
