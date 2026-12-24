import type { PortfolioGoal, PortfolioGoalKind } from '@/app/api/v1/portfolio';
import type { Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { isCalendarDay } from '@/lib/dates';
import {
  compareDecimals,
  decimalOfUnits,
  decimalPlacesOf,
  isNonzeroDecimal,
  isStorableDecimal,
  unitsOf
} from '@/lib/decimal';
import * as z from '@/lib/zod';
import type { DecimalString, Maybe } from '@/types';

export const GOAL_KINDS: ReadonlyArray<PortfolioGoalKind> = [
  'NET_VALUE',
  'MONTHLY_INCOME'
];
export const GOAL_NAME_MAX_LENGTH = 80;
export const DEFAULT_ANNUAL_RETURN_PERCENT = '0';

const MAX_ANNUAL_RETURN_FRACTION: DecimalString = '10';
const TRAILING_ZEROS = /\.?0+$/;

const stripZeros = (value: DecimalString) =>
  (value.includes('.')
    ? value.replace(TRAILING_ZEROS, '')
    : value) as DecimalString;

export const annualPercentToFraction = (
  percent: DecimalString
): DecimalString => {
  const places = decimalPlacesOf(percent);

  return stripZeros(decimalOfUnits(unitsOf(percent, places), places + 2));
};

export const annualFractionToPercent = (
  fraction: DecimalString
): DecimalString => {
  const places = Math.max(decimalPlacesOf(fraction), 2);

  return stripZeros(decimalOfUnits(unitsOf(fraction, places), places - 2));
};

const parseExpectedAnnualReturn = (
  text: string,
  format: Format,
  invalidMessage: string,
  ctx: z.RefinementCtx
): DecimalString | null => {
  if (text === '') return null;

  const reading = format.readDecimal(text);

  if (reading.outcome !== 'read') {
    ctx.addIssue({ code: 'custom', message: invalidMessage });

    return z.NEVER;
  }

  const fraction = annualPercentToFraction(reading.value);

  if (compareDecimals(fraction, MAX_ANNUAL_RETURN_FRACTION) > 0) {
    ctx.addIssue({ code: 'custom', message: invalidMessage });

    return z.NEVER;
  }

  return fraction;
};

export type GoalFormPayload = {
  name: string;
  kind: PortfolioGoalKind;
  targetAmount: DecimalString;
  currency: string;
  targetDate: Maybe<string>;
  expectedAnnualReturn: Maybe<DecimalString>;
};

const parsePositiveAmount = (
  text: string,
  format: Format
): DecimalString | null => {
  if (isStorableDecimal(text)) return isNonzeroDecimal(text) ? text : null;

  const reading = format.readDecimal(text);

  if (
    reading.outcome !== 'read' ||
    !isStorableDecimal(reading.value) ||
    !isNonzeroDecimal(reading.value)
  )
    return null;

  return reading.value;
};

export const goalFormSchemaFor = (
  t: Translator<'investments.goals.form'>,
  tValidation: Translator<'validation'>,
  format: Format
) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, t('nameRequired'))
      .max(
        GOAL_NAME_MAX_LENGTH,
        t('nameTooLong', { max: GOAL_NAME_MAX_LENGTH })
      ),
    kind: z.enum(GOAL_KINDS),
    currency: z.string().min(1),
    targetAmount: z
      .string()
      .trim()
      .transform((text, ctx) => {
        const amount = parsePositiveAmount(text, format);

        if (amount === null) {
          ctx.addIssue({ code: 'custom', message: t('amountRequired') });

          return z.NEVER;
        }

        return amount;
      }),
    targetDate: z
      .string()
      .refine(
        (day) => day === '' || isCalendarDay(day),
        tValidation('day.invalid')
      )
      .transform((day) => (day === '' ? null : day)),
    expectedAnnualReturn: z
      .string()
      .trim()
      .transform((text, ctx) =>
        parseExpectedAnnualReturn(
          text,
          format,
          t('expectedAnnualReturnInvalid'),
          ctx
        )
      )
  });

export type GoalFormInput = z.input<ReturnType<typeof goalFormSchemaFor>>;
export type GoalFormOutput = z.output<ReturnType<typeof goalFormSchemaFor>>;

const GOAL_FIELDS = [
  'name',
  'kind',
  'currency',
  'targetAmount',
  'targetDate',
  'expectedAnnualReturn'
] as const satisfies ReadonlyArray<keyof GoalFormInput>;

export const goalFieldOfPath = (
  path: string
): keyof GoalFormInput | undefined =>
  GOAL_FIELDS.find((field) => field === path);

export const goalDefaultValuesOf = (
  goal: PortfolioGoal | undefined,
  defaultCurrency: string,
  format: Format
): GoalFormInput => ({
  name: goal?.name ?? '',
  kind: goal?.kind ?? 'NET_VALUE',
  currency: goal?.currency ?? defaultCurrency,
  targetAmount: goal?.targetAmount ?? '',
  targetDate: goal?.targetDate ?? '',
  expectedAnnualReturn:
    goal?.expectedAnnualReturn !== undefined &&
    goal.expectedAnnualReturn !== null
      ? format.decimalInputTextOf(
          annualFractionToPercent(goal.expectedAnnualReturn)
        )
      : ''
});

export const simulatorSchemaFor = (
  t: Translator<'investments.goals.simulator'>,
  format: Format
) =>
  z.object({
    monthlyContribution: z
      .string()
      .trim()
      .transform((text, ctx) => {
        const amount = parsePositiveAmount(text, format);

        if (amount === null) {
          ctx.addIssue({ code: 'custom', message: t('monthlyRequired') });

          return z.NEVER;
        }

        return amount;
      }),
    expectedAnnualReturn: z
      .string()
      .trim()
      .transform(
        (text, ctx): DecimalString =>
          parseExpectedAnnualReturn(
            text,
            format,
            t('annualReturnInvalid'),
            ctx
          ) ?? '0'
      )
  });

export type SimulatorInput = z.input<ReturnType<typeof simulatorSchemaFor>>;
export type SimulatorOutput = z.output<ReturnType<typeof simulatorSchemaFor>>;

const SIMULATOR_FIELDS = [
  'monthlyContribution',
  'expectedAnnualReturn'
] as const satisfies ReadonlyArray<keyof SimulatorInput>;

export const simulatorFieldOfPath = (
  path: string
): keyof SimulatorInput | undefined =>
  SIMULATOR_FIELDS.find((field) => field === path);
