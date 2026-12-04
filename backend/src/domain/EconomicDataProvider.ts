import type { PriceRange } from './MarketDataProvider';
import type { EconomicIndex } from './models';

export type ObservedEconomicPoint = {
  date: Date;
  value: string;
  source: string;
};

export type EconomicSeriesLookup =
  | { outcome: 'quoted'; points: Array<ObservedEconomicPoint> }
  | { outcome: 'unavailable' };

export interface EconomicDataProvider {
  getSeries(
    series: EconomicIndex,
    range: PriceRange
  ): Promise<EconomicSeriesLookup>;
}
