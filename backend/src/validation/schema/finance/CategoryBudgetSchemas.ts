import { z } from 'zod';

import { DEFAULT_FINANCE_CURRENCY } from '@/config/Constants';
import { formatCalendarMonth } from '@/domain/CalendarDay';

import { currencyCodeSchema } from '../CurrencyCodeSchema';
import { positiveDecimalSchema } from '../DecimalSchema';
import {
  calendarMonthSchema,
  ExpenseCategorySchema,
  financeIdSchema,
  ReferenceDaySchema,
  requireMinorUnits
} from './FinanceFieldSchemas';

export const CategoryBudgetParamsSchema = z.object({
  id: financeIdSchema('Budget id')
});

export const GetBudgetsQuerySchema = z.object({
  month: calendarMonthSchema('Month').transform(formatCalendarMonth).optional(),
  currency: currencyCodeSchema('Currency').optional(),
  today: ReferenceDaySchema
});

export const UpsertCategoryBudgetSchema = z
  .object({
    category: ExpenseCategorySchema,
    currency: currencyCodeSchema('Currency').default(DEFAULT_FINANCE_CURRENCY),
    month: calendarMonthSchema('Month').transform(formatCalendarMonth),
    amount: positiveDecimalSchema('Amount'),
    rollover: z.boolean('Rollover must be a boolean').default(false),
    rolloverNegative: z
      .boolean('Rollover negative must be a boolean')
      .default(true)
  })
  .superRefine(requireMinorUnits(['amount']));

export const CopyCategoryBudgetsSchema = z
  .object({
    fromMonth: calendarMonthSchema('From month').transform(formatCalendarMonth),
    toMonth: calendarMonthSchema('To month').transform(formatCalendarMonth),
    currency: currencyCodeSchema('Currency').optional()
  })
  .refine(({ fromMonth, toMonth }) => fromMonth !== toMonth, {
    path: ['toMonth'],
    message: 'Target month must be different from source month'
  });
