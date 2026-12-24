import type {
  FixedIncomeIndex,
  FixedIncomeInstrumentType
} from '@/app/api/v1/assets';
import { INSTRUMENT_LIMITS } from '@/common/constants';
import type { Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { isCalendarDay } from '@/lib/dates';
import { isNonzeroDecimal } from '@/lib/decimal';
import * as z from '@/lib/zod';

export const FIXED_INCOME_SYMBOL_PATTERN = new RegExp(
  `^[A-Z0-9]{1,${INSTRUMENT_LIMITS.FixedIncomeSymbolMaxLength}}$`
);

export const FIXED_INCOME_TYPES: ReadonlyArray<FixedIncomeInstrumentType> = [
  'BOND',
  'TREASURY',
  'CASH'
];

export const FIXED_INCOME_INDEXES: ReadonlyArray<FixedIncomeIndex> = [
  'CDI_PERCENT',
  'CDI_PLUS',
  'IPCA_PLUS',
  'SELIC_PLUS',
  'PREFIXED'
];

export type FixedIncomeFormValues = {
  symbol: string;
  name: string;
  type: FixedIncomeInstrumentType;
  indexer: FixedIncomeIndex;
  rate: string;
  issueDate: string;
  applicationDate: string;
  maturityDate: string;
  liquidity: string;
  isTaxExempt: boolean;
};

export const fixedIncomeSchemaFor = (
  t: Translator<'investments.assets.add.fixedIncome'>,
  format: Format,
  requireSymbol: boolean
) =>
  z
    .object({
      symbol: requireSymbol
        ? z
            .string()
            .trim()
            .transform((value) => value.toUpperCase())
            .refine(
              (value) => FIXED_INCOME_SYMBOL_PATTERN.test(value),
              t('invalidSymbol')
            )
        : z.string(),
      name: z
        .string()
        .trim()
        .min(1, t('nameRequired'))
        .max(
          INSTRUMENT_LIMITS.FixedIncomeNameMaxLength,
          t('nameTooLong', { max: INSTRUMENT_LIMITS.FixedIncomeNameMaxLength })
        ),
      type: z.enum(FIXED_INCOME_TYPES),
      indexer: z.enum(FIXED_INCOME_INDEXES),
      rate: z
        .string()
        .trim()
        .transform((text, ctx) => {
          const reading = format.readDecimal(text);

          if (reading.outcome !== 'read' || !isNonzeroDecimal(reading.value)) {
            ctx.addIssue({ code: 'custom', message: t('invalidRate') });

            return z.NEVER;
          }

          return reading.value;
        }),
      issueDate: z
        .string()
        .refine((day) => isCalendarDay(day), t('issueDateRequired')),
      applicationDate: z.string(),
      maturityDate: z.string(),
      liquidity: z
        .string()
        .trim()
        .max(
          INSTRUMENT_LIMITS.FixedIncomeLiquidityMaxLength,
          t('liquidityTooLong', {
            max: INSTRUMENT_LIMITS.FixedIncomeLiquidityMaxLength
          })
        )
        .transform((value) => (value === '' ? null : value)),
      isTaxExempt: z.boolean()
    })
    .superRefine(({ issueDate, applicationDate, maturityDate }, ctx) => {
      if (maturityDate !== '' && maturityDate <= issueDate)
        ctx.addIssue({
          code: 'custom',
          path: ['maturityDate'],
          message: t('maturityBeforeIssue')
        });

      if (applicationDate !== '' && applicationDate < issueDate)
        ctx.addIssue({
          code: 'custom',
          path: ['applicationDate'],
          message: t('applicationBeforeIssue')
        });

      if (
        applicationDate !== '' &&
        maturityDate !== '' &&
        applicationDate >= maturityDate
      )
        ctx.addIssue({
          code: 'custom',
          path: ['applicationDate'],
          message: t('applicationAfterMaturity')
        });
    });

export type FixedIncomeFormOutput = z.output<
  ReturnType<typeof fixedIncomeSchemaFor>
>;

const FIXED_INCOME_FIELDS = [
  'symbol',
  'name',
  'type',
  'indexer',
  'rate',
  'issueDate',
  'applicationDate',
  'maturityDate',
  'liquidity',
  'isTaxExempt'
] as const satisfies ReadonlyArray<keyof FixedIncomeFormValues>;

export const fixedIncomeFieldOfPath = (
  path: string
): keyof FixedIncomeFormValues | undefined => {
  const clean = path.startsWith('fixedIncome.')
    ? path.slice('fixedIncome.'.length)
    : path;

  return FIXED_INCOME_FIELDS.find((field) => field === clean);
};
