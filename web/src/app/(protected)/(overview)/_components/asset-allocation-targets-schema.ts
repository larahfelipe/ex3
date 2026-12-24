import type {
  InstrumentType,
  PortfolioAllocation
} from '@/app/api/v1/portfolio';
import type { Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import {
  isTargetPercent,
  percentOfShare,
  percentUnitsOf,
  shareOfPercentUnits,
  WHOLE_PERCENT_UNITS
} from '@/lib/allocation-targets';
import {
  compareDecimals,
  decimalOfUnits,
  decimalPlacesOf,
  unitsOf
} from '@/lib/decimal';
import * as z from '@/lib/zod';
import type { DecimalString } from '@/types';

export type AssetTargetsFormInput = {
  percents: Record<string, string>;
  tolerances: Record<string, string>;
};

export type AssetTargetsFormOutput = {
  percents: Record<string, DecimalString | null>;
  tolerances: Record<string, DecimalString | null>;
};

export type AssetTargetEntry = Record<'symbol', string> &
  Partial<Record<'name', string>> &
  Partial<Record<'classAllocation', DecimalString>> &
  Record<'isHeld', boolean>;

export type AssetTargetClassGroup = Record<'type', InstrumentType> &
  Partial<Record<'allocation' | 'classTarget', DecimalString>> &
  Record<'entries', Array<AssetTargetEntry>>;

export type ClassTotal = Record<'type', InstrumentType> &
  Record<'units', bigint> &
  Record<'hasValues', boolean>;

export const MAX_PERCENT_LENGTH = '100.00'.length;

const DISPLAYED_SHARE_DECIMALS = 6;

export const targetPercentOf = (text: string, { readDecimal }: Format) => {
  const reading = readDecimal(text.trim());

  return reading.outcome === 'read' && isTargetPercent(reading.value)
    ? reading.value
    : null;
};

const shareOf = (part: DecimalString, whole: DecimalString) => {
  const scale = Math.max(decimalPlacesOf(part), decimalPlacesOf(whole));
  const wholeUnits = unitsOf(whole, scale);

  if (wholeUnits === 0n) return undefined;

  return decimalOfUnits(
    (unitsOf(part, scale) * 10n ** BigInt(DISPLAYED_SHARE_DECIMALS)) /
      wholeUnits,
    DISPLAYED_SHARE_DECIMALS
  );
};

/**
 * Groups every asset the plan can name, held or already planned, by its
 * current class: the classes in the order of their share of the portfolio,
 * then the classes only a planned asset is in.
 */
export const assetTargetClassGroupsOf = ({
  byType,
  byAsset,
  targets,
  assetTargets = []
}: PortfolioAllocation): Array<AssetTargetClassGroup> => {
  const comparisonOf = new Map(
    assetTargets.map((comparison) => [comparison.symbol, comparison])
  );
  const classValueOf = new Map(
    byType.map(({ type, marketValue }) => [type, marketValue])
  );
  const heldSymbols = new Set(byAsset.map(({ symbol }) => symbol));
  const entries: Array<Record<'type', InstrumentType> & AssetTargetEntry> = [
    ...byAsset.map(({ symbol, name, type, marketValue }) => {
      const classValue = classValueOf.get(type);
      const classAllocation =
        comparisonOf.get(symbol)?.classAllocation ??
        (marketValue === undefined || classValue === undefined
          ? undefined
          : shareOf(marketValue, classValue));

      return {
        type,
        symbol,
        name,
        isHeld: true,
        ...(classAllocation !== undefined && { classAllocation })
      };
    }),
    ...assetTargets
      .filter(({ symbol }) => !heldSymbols.has(symbol))
      .map(({ symbol, name, type }) => ({
        type,
        symbol,
        name,
        isHeld: false
      }))
  ];
  const classOrder = new Map(
    byType
      .toSorted((left, right) =>
        compareDecimals(right.allocation ?? '0', left.allocation ?? '0')
      )
      .map(({ type }, index) => [type, index])
  );

  return [...Map.groupBy(entries, ({ type }) => type)]
    .toSorted(
      ([left], [right]) =>
        (classOrder.get(left) ?? classOrder.size) -
          (classOrder.get(right) ?? classOrder.size) ||
        left.localeCompare(right)
    )
    .map(([type, members]) => {
      const held = byType.find((group) => group.type === type);
      const classTarget = targets?.find((group) => group.type === type);

      return {
        type,
        ...(held?.allocation !== undefined && { allocation: held.allocation }),
        ...(classTarget !== undefined && { classTarget: classTarget.target }),
        entries: members.map(({ symbol, name, isHeld, classAllocation }) => ({
          symbol,
          name,
          isHeld,
          ...(classAllocation !== undefined && { classAllocation })
        }))
      };
    });
};

export const classTotalsOf = (
  groups: ReadonlyArray<AssetTargetClassGroup>,
  percents: Record<string, string | undefined>,
  format: Format
): Array<ClassTotal> =>
  groups.map(({ type, entries }) => ({
    type,
    hasValues: entries.some(
      ({ symbol }) => (percents[symbol] ?? '').trim() !== ''
    ),
    units: entries.reduce((sum, { symbol }) => {
      const parsed = targetPercentOf(percents[symbol] ?? '', format);

      return parsed === null ? sum : sum + percentUnitsOf(parsed);
    }, 0n)
  }));

export const isClassWhole = ({ units }: ClassTotal) =>
  units === WHOLE_PERCENT_UNITS;

/**
 * Splits 100% across the symbols at 0.01 p.p., giving the cents left over to
 * the first symbols so the parts add up to exactly 100%.
 */
export const evenPercentsOf = (
  symbols: ReadonlyArray<string>,
  format: Format
) => {
  const count = BigInt(symbols.length);

  if (count === 0n) return {};

  const part = WHOLE_PERCENT_UNITS / count;
  const leftover = WHOLE_PERCENT_UNITS - part * count;

  return Object.fromEntries(
    symbols.map((symbol, index) => [
      symbol,
      format.decimalInputTextOf(
        percentOfShare(
          shareOfPercentUnits(part + (BigInt(index) < leftover ? 1n : 0n))
        )
      )
    ])
  );
};

export const assetTargetsSchemaFor = (
  symbols: ReadonlyArray<string>,
  t: Translator<'validation'>,
  format: Format
) => {
  const percentField = z
    .string()
    .trim()
    .transform((text, ctx) => {
      if (text === '') return null;

      const percent = targetPercentOf(text, format);

      if (percent === null) {
        ctx.addIssue({ code: 'custom', message: t('targets.invalid') });

        return z.NEVER;
      }

      return percent;
    });

  return z.object({
    percents: z.object(
      Object.fromEntries(symbols.map((symbol) => [symbol, percentField]))
    ),
    tolerances: z.object(
      Object.fromEntries(symbols.map((symbol) => [symbol, percentField]))
    )
  });
};

export const initialValuesOf = (
  symbols: ReadonlyArray<string>,
  { assetTargets }: PortfolioAllocation,
  format: Format
): AssetTargetsFormInput => {
  const comparisonOf = new Map(
    assetTargets?.map((comparison) => [comparison.symbol, comparison])
  );
  const inputTextOf = (share: DecimalString | undefined) =>
    share === undefined ? '' : format.decimalInputTextOf(percentOfShare(share));

  return {
    percents: Object.fromEntries(
      symbols.map((symbol) => {
        const target = comparisonOf.get(symbol)?.target;

        return [symbol, target === '0' ? '' : inputTextOf(target)];
      })
    ),
    tolerances: Object.fromEntries(
      symbols.map((symbol) => [
        symbol,
        inputTextOf(comparisonOf.get(symbol)?.tolerance)
      ])
    )
  };
};
