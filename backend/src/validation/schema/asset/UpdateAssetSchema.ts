import { z } from 'zod';

import { FixedIncomeInstrumentTypes } from '@/config/Constants';

import { PortfolioScopeSchema } from '../PortfolioScopeSchema';
import { AssetSymbolSchema, NewAssetSymbolSchema } from './AssetSymbolSchema';
import {
  FixedIncomeIndexerSchema,
  FixedIncomeLiquiditySchema,
  FixedIncomeNameSchema,
  FixedIncomeRateSchema,
  isoCalendarDaySchema
} from './CreateAssetSchema';

const FixedIncomeSpecUpdateSchema = z
  .object({
    name: FixedIncomeNameSchema.optional(),
    type: z.enum(FixedIncomeInstrumentTypes).optional(),
    indexer: FixedIncomeIndexerSchema.optional(),
    rate: FixedIncomeRateSchema.optional(),
    issueDate: isoCalendarDaySchema('Issue date').optional(),
    applicationDate: isoCalendarDaySchema('Application date')
      .nullable()
      .optional(),
    maturityDate: isoCalendarDaySchema('Maturity date').nullable().optional(),
    liquidity: FixedIncomeLiquiditySchema.nullable().optional(),
    isTaxExempt: z.boolean().optional()
  })
  .refine(
    (fields) => Object.values(fields).some((value) => value !== undefined),
    { message: 'At least one fixed-income field must be provided' }
  )
  .refine(
    ({ issueDate, maturityDate }) =>
      issueDate === undefined ||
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
      issueDate === undefined ||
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

export const UpdateAssetSchema = z
  .object({
    ...PortfolioScopeSchema.shape,
    oldSymbol: AssetSymbolSchema,
    newSymbol: NewAssetSymbolSchema.optional(),
    fixedIncome: FixedIncomeSpecUpdateSchema.optional()
  })
  .refine(
    ({ newSymbol, fixedIncome }) =>
      newSymbol !== undefined || fixedIncome !== undefined,
    {
      message: 'Provide a new symbol or fixed-income fields to update'
    }
  )
  .refine(
    ({ newSymbol, fixedIncome }) =>
      !(newSymbol !== undefined && fixedIncome !== undefined),
    {
      path: ['fixedIncome'],
      message: 'Provide either a new symbol or fixed-income fields to update'
    }
  );
