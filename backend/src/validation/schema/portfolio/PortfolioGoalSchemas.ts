import { Prisma } from '@prisma/client';
import { z } from 'zod';

import { PortfolioGoalKinds } from '@/config/Constants';
import { parseCalendarDay } from '@/domain/CalendarDay';

import { currencyCodeSchema } from '../CurrencyCodeSchema';
import { decimalSchema, positiveDecimalSchema } from '../DecimalSchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';

const GOAL_KINDS = Object.values(PortfolioGoalKinds);
const GOAL_NAME_MAX_LENGTH = 80;
const MAX_EXPECTED_ANNUAL_RETURN = new Prisma.Decimal(10);

const goalDateSchema = z
  .string()
  .refine((value) => parseCalendarDay(value) !== null, {
    message: 'Target date must be a calendar day as YYYY-MM-DD'
  })
  .nullable()
  .optional();

const expectedAnnualReturnValueSchema = decimalSchema(
  'Expected annual return'
).refine((value) => new Prisma.Decimal(value).lte(MAX_EXPECTED_ANNUAL_RETURN), {
  message: 'Expected annual return must be between 0 and 10'
});

const expectedAnnualReturnSchema = expectedAnnualReturnValueSchema
  .nullable()
  .optional();

export const PortfolioGoalIdSchema = z.object({
  id: z.uuid('Goal id must be a valid UUID')
});

export const GetPortfolioGoalsSchema = PortfolioScopeSchema;

export const CreatePortfolioGoalSchema = z.object({
  ...PortfolioScopeSchema.shape,
  name: z
    .string()
    .trim()
    .min(1, 'Goal name is required')
    .max(
      GOAL_NAME_MAX_LENGTH,
      `Goal name must have at most ${GOAL_NAME_MAX_LENGTH} characters`
    ),
  kind: z.enum(GOAL_KINDS, `Goal kind must be one of ${GOAL_KINDS.join(', ')}`),
  targetAmount: positiveDecimalSchema('Target amount'),
  currency: currencyCodeSchema('Currency'),
  targetDate: goalDateSchema,
  expectedAnnualReturn: expectedAnnualReturnSchema
});

export const UpdatePortfolioGoalSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Goal name is required')
      .max(
        GOAL_NAME_MAX_LENGTH,
        `Goal name must have at most ${GOAL_NAME_MAX_LENGTH} characters`
      )
      .optional(),
    kind: z
      .enum(GOAL_KINDS, `Goal kind must be one of ${GOAL_KINDS.join(', ')}`)
      .optional(),
    targetAmount: positiveDecimalSchema('Target amount').optional(),
    currency: currencyCodeSchema('Currency').optional(),
    targetDate: goalDateSchema,
    expectedAnnualReturn: expectedAnnualReturnSchema
  })
  .refine(
    (payload) => Object.values(payload).some((value) => value !== undefined),
    { message: 'Provide at least one field to update' }
  );

export const SimulatePortfolioGoalSchema = z
  .object({
    goalId: z.uuid('Goal id must be a valid UUID').optional(),
    monthlyContribution: positiveDecimalSchema('Monthly contribution'),
    expectedAnnualReturn: expectedAnnualReturnValueSchema.optional(),
    currentAmount: decimalSchema('Current amount').optional(),
    targetAmount: positiveDecimalSchema('Target amount').optional()
  })
  .superRefine(({ goalId, targetAmount }, ctx) => {
    if (goalId === undefined && targetAmount === undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['targetAmount'],
        message: 'Target amount is required when goalId is not provided'
      });
  });
