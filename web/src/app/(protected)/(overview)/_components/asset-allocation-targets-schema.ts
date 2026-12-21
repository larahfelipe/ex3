import type { PortfolioAllocation } from '@/app/api/v1/portfolio';
import type { Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { isTargetPercent, percentOfShare } from '@/lib/allocation-targets';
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

export const MAX_PERCENT_LENGTH = '100.00'.length;

export const targetPercentOf = (text: string, { readDecimal }: Format) => {
  const reading = readDecimal(text.trim());

  return reading.outcome === 'read' && isTargetPercent(reading.value)
    ? reading.value
    : null;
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
  allocation: PortfolioAllocation
): AssetTargetsFormInput => ({
  percents: Object.fromEntries(
    symbols.map((symbol) => {
      const existing = allocation.assetTargets?.find(
        (item) => item.symbol === symbol
      )?.target;

      return [
        symbol,
        existing === undefined || existing === '0'
          ? ''
          : percentOfShare(existing)
      ];
    })
  ),
  tolerances: Object.fromEntries(
    symbols.map((symbol) => {
      const existing = allocation.assetTargets?.find(
        (item) => item.symbol === symbol
      )?.tolerance;

      return [symbol, existing === undefined ? '' : percentOfShare(existing)];
    })
  )
});
