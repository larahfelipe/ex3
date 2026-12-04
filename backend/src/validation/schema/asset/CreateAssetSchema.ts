import { z } from 'zod';

import {
  FixedIncomeIndexes,
  FixedIncomeInstrumentTypes,
  InstrumentLimits
} from '@/config/Constants';
import { parseCalendarDay } from '@/domain/CalendarDay';

import { positiveDecimalSchema } from '../DecimalSchema';
import { InstrumentAttributesSchema } from '../instrument/InstrumentAttributesSchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';
import { FixedIncomeSymbolSchema } from './AssetSymbolSchema';

export const FIXED_INCOME_INDEXES = Object.values(FixedIncomeIndexes);

export const isoCalendarDaySchema = (field: string) =>
  z.string().refine((value) => parseCalendarDay(value) !== null, {
    message: `${field} must be a calendar day as YYYY-MM-DD`
  });

export const FixedIncomeLiquiditySchema = z
  .string()
  .trim()
  .min(1, 'Liquidity must not be empty')
  .max(60, 'Liquidity must have at most 60 characters');

export const FixedIncomeNameSchema = z
  .string()
  .trim()
  .min(1, 'Name must have at least 1 character')
  .max(
    InstrumentLimits.NAME_MAX_LENGTH,
    `Name must have at most ${InstrumentLimits.NAME_MAX_LENGTH} characters`
  );

export const FixedIncomeIndexerSchema = z.enum(
  FIXED_INCOME_INDEXES,
  `Indexer must be one of ${FIXED_INCOME_INDEXES.join(', ')}`
);

export const FixedIncomeRateSchema = positiveDecimalSchema('Rate');

const FixedIncomeCurrencySchema = z
  .string({ error: 'Fixed-income currency must be BRL' })
  .trim()
  .toUpperCase()
  .pipe(z.literal('BRL', { error: 'Fixed-income currency must be BRL' }))
  .default('BRL');

const FixedIncomeSpecInputSchema = z
  .object({
    name: FixedIncomeNameSchema,
    type: z.enum(FixedIncomeInstrumentTypes),
    currency: FixedIncomeCurrencySchema,
    indexer: FixedIncomeIndexerSchema,
    rate: FixedIncomeRateSchema,
    issueDate: isoCalendarDaySchema('Issue date'),
    applicationDate: isoCalendarDaySchema('Application date')
      .nullable()
      .optional(),
    maturityDate: isoCalendarDaySchema('Maturity date').nullable().optional(),
    liquidity: FixedIncomeLiquiditySchema.nullable().optional(),
    isTaxExempt: z.boolean().default(false)
  })
  .refine(
    ({ issueDate, maturityDate }) =>
      maturityDate === undefined ||
      maturityDate === null ||
      maturityDate > issueDate,
    {
      path: ['maturityDate'],
      message: 'Maturity date must be after issue date'
    }
  )
  .refine(
    ({ issueDate, applicationDate }) =>
      applicationDate === undefined ||
      applicationDate === null ||
      applicationDate >= issueDate,
    {
      path: ['applicationDate'],
      message: 'Application date must not be before issue date'
    }
  )
  .refine(
    ({ applicationDate, maturityDate }) =>
      applicationDate === undefined ||
      applicationDate === null ||
      maturityDate === undefined ||
      maturityDate === null ||
      applicationDate < maturityDate,
    {
      path: ['applicationDate'],
      message: 'Application date must be before maturity date'
    }
  );

export const CreateAssetSchema = z
  .object({
    ...PortfolioScopeSchema.shape,
    symbol: FixedIncomeSymbolSchema,
    listing: InstrumentAttributesSchema.pick({
      market: true,
      currency: true
    }).optional(),
    fixedIncome: FixedIncomeSpecInputSchema.optional()
  })
  .superRefine(({ symbol, fixedIncome }, ctx) => {
    if (
      fixedIncome === undefined &&
      symbol.length > InstrumentLimits.SYMBOL_MAX_LENGTH
    )
      ctx.addIssue({
        code: 'too_big',
        origin: 'string',
        maximum: InstrumentLimits.SYMBOL_MAX_LENGTH,
        inclusive: true,
        path: ['symbol'],
        message: `Asset symbol must have at most ${InstrumentLimits.SYMBOL_MAX_LENGTH} characters`
      });
  })
  .refine(({ listing, fixedIncome }) => !(listing && fixedIncome), {
    path: ['fixedIncome'],
    message: 'Choose either a market listing or a fixed-income specification'
  });
