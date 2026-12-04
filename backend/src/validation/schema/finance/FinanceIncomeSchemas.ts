import { z } from 'zod';

import {
  DEFAULT_FINANCE_CURRENCY,
  FinanceLimits,
  FinanceMessages,
  IncomeCategories,
  IncomeKinds,
  IncomeStatusFilters,
  RecurringIncomeStatuses
} from '@/config/Constants';
import { differenceInDays, utcToday } from '@/domain/CalendarDay';

import { boundedTextSchema } from '../BoundedTextSchema';
import { currencyCodeSchema } from '../CurrencyCodeSchema';
import { positiveDecimalSchema } from '../DecimalSchema';
import { PageQuerySchema } from '../PaginationQuerySchema';
import {
  calendarDaySchema,
  financeIdSchema,
  RecurrenceFrequencySchema,
  ReferenceDaySchema,
  requireMinorUnits
} from './FinanceFieldSchemas';

const enumList = (values: Record<string, string>) =>
  Object.values(values)
    .map((value) => `\`${value}\``)
    .join(', ');

const upperEnum = <Values extends Record<string, string>>(
  values: Values,
  field: string
) =>
  z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(values, `${field} must be one of ${enumList(values)}`));

export const IncomeCategorySchema = upperEnum(IncomeCategories, 'Category');
export const IncomeStatusFilterSchema = upperEnum(
  IncomeStatusFilters,
  'Status'
);
export const IncomeKindSchema = upperEnum(IncomeKinds, 'Kind');
export const RecurringIncomeStatusSchema = upperEnum(
  RecurringIncomeStatuses,
  'Status'
);

export const IncomeIdSchema = financeIdSchema('Income id');
export const IncomeReceiptIdSchema = financeIdSchema('Income receipt id');
export const RecurringIncomeIdSchema = financeIdSchema('Recurring income id');

const IncomeDescriptionSchema = z.object({
  description: boundedTextSchema(
    'Description',
    FinanceLimits.DESCRIPTION_MAX_LENGTH
  ),
  category: IncomeCategorySchema,
  subcategory: boundedTextSchema(
    'Subcategory',
    FinanceLimits.SUBCATEGORY_MAX_LENGTH
  )
    .nullable()
    .default(null),
  account: boundedTextSchema('Account', FinanceLimits.ACCOUNT_MAX_LENGTH)
    .nullable()
    .default(null),
  notes: boundedTextSchema('Notes', FinanceLimits.NOTES_MAX_LENGTH)
    .nullable()
    .default(null)
});

export const IncomeParamsSchema = z.object({ id: IncomeIdSchema });

export const IncomeReadSchema = z.object({
  id: IncomeIdSchema,
  today: ReferenceDaySchema
});

export const CreateIncomeSchema = z
  .object({
    ...IncomeDescriptionSchema.shape,
    amount: positiveDecimalSchema('Amount'),
    currency: currencyCodeSchema('Currency').default(DEFAULT_FINANCE_CURRENCY),
    expectedDate: calendarDaySchema('Expected date')
  })
  .superRefine(requireMinorUnits(['amount']));

export const UpdateIncomeSchema = z.object({
  id: IncomeIdSchema,
  description: IncomeDescriptionSchema.shape.description.optional(),
  category: IncomeCategorySchema.optional(),
  subcategory: IncomeDescriptionSchema.shape.subcategory.unwrap().optional(),
  account: IncomeDescriptionSchema.shape.account.unwrap().optional(),
  notes: IncomeDescriptionSchema.shape.notes.unwrap().optional(),
  amount: positiveDecimalSchema('Amount').optional(),
  expectedDate: calendarDaySchema('Expected date').optional(),
  cancelled: z.boolean('Cancelled must be a boolean').optional()
});

export const ReceiveIncomeSchema = z.object({
  id: IncomeIdSchema,
  amount: positiveDecimalSchema('Amount').optional(),
  receivedOn: calendarDaySchema('Received date')
    .refine(
      (day) =>
        differenceInDays(day, utcToday()) <=
        FinanceLimits.REFERENCE_DAY_TOLERANCE_DAYS,
      FinanceMessages.PAYMENT_IN_FUTURE
    )
    .optional(),
  notes: boundedTextSchema('Notes', FinanceLimits.NOTES_MAX_LENGTH)
    .nullable()
    .default(null),
  today: ReferenceDaySchema
});

export const VoidIncomeReceiptSchema = z.object({
  id: IncomeIdSchema,
  receiptId: IncomeReceiptIdSchema,
  today: ReferenceDaySchema
});

export const GetIncomesQuerySchema = z.object({
  ...PageQuerySchema.shape,
  today: ReferenceDaySchema,
  status: IncomeStatusFilterSchema.optional(),
  kind: IncomeKindSchema.optional(),
  category: IncomeCategorySchema.optional(),
  currency: currencyCodeSchema('Currency').optional(),
  expectedFrom: calendarDaySchema('Expected from').optional(),
  expectedTo: calendarDaySchema('Expected to').optional(),
  search: boundedTextSchema(
    'Search',
    FinanceLimits.SEARCH_MAX_LENGTH
  ).optional()
});

export const RecurringIncomeParamsSchema = z.object({
  id: RecurringIncomeIdSchema
});

export const GetRecurringIncomesQuerySchema = z.object({
  ...PageQuerySchema.shape,
  today: ReferenceDaySchema,
  currency: currencyCodeSchema('Currency').optional(),
  status: RecurringIncomeStatusSchema.optional()
});

export const CreateRecurringIncomeSchema = z
  .object({
    ...IncomeDescriptionSchema.shape,
    amount: positiveDecimalSchema('Amount'),
    isVariable: z.boolean('Variable flag must be a boolean').default(false),
    currency: currencyCodeSchema('Currency').default(DEFAULT_FINANCE_CURRENCY),
    frequency: RecurrenceFrequencySchema,
    startDate: calendarDaySchema('Start date'),
    endDate: calendarDaySchema('End date').nullable().default(null),
    today: ReferenceDaySchema
  })
  .superRefine(requireMinorUnits(['amount']))
  .refine(
    ({ startDate, endDate }) =>
      endDate === null || endDate.getTime() >= startDate.getTime(),
    { path: ['endDate'], message: FinanceMessages.END_BEFORE_START }
  );

export const UpdateRecurringIncomeSchema = z.object({
  id: RecurringIncomeIdSchema,
  description: IncomeDescriptionSchema.shape.description.optional(),
  category: IncomeCategorySchema.optional(),
  subcategory: IncomeDescriptionSchema.shape.subcategory.unwrap().optional(),
  account: IncomeDescriptionSchema.shape.account.unwrap().optional(),
  notes: IncomeDescriptionSchema.shape.notes.unwrap().optional(),
  amount: positiveDecimalSchema('Amount').optional(),
  isVariable: z.boolean('Variable flag must be a boolean').optional(),
  endDate: calendarDaySchema('End date').nullable().optional(),
  effectiveFrom: calendarDaySchema('Effective from').optional(),
  today: ReferenceDaySchema
});

export const CancelRecurringIncomeSchema = z.object({
  id: RecurringIncomeIdSchema,
  effectiveFrom: calendarDaySchema('Effective from').optional(),
  today: ReferenceDaySchema
});

export const GetCashFlowQuerySchema = z.object({
  currency: currencyCodeSchema('Currency').optional(),
  months: z.coerce
    .number('Months must be a number')
    .int('Months must be an integer')
    .min(1, 'Months must be at least 1')
    .max(12, 'Months must be at most 12')
    .default(6),
  today: ReferenceDaySchema
});
