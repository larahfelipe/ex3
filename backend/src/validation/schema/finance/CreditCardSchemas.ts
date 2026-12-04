import { z } from 'zod';

import {
  DEFAULT_FINANCE_CURRENCY,
  FinanceLimits,
  FinanceMessages
} from '@/config/Constants';
import {
  differenceInDays,
  formatCalendarMonth,
  utcToday
} from '@/domain/CalendarDay';

import { boundedTextSchema } from '../BoundedTextSchema';
import { currencyCodeSchema } from '../CurrencyCodeSchema';
import { positiveDecimalSchema } from '../DecimalSchema';
import {
  calendarDaySchema,
  calendarMonthSchema,
  CardBrandSchema,
  CreditCardIdSchema,
  PaymentMethodSchema,
  ReferenceDaySchema,
  requireMinorUnits
} from './FinanceFieldSchemas';

const CARD_NUMBER_PATTERN = /(?:\d[ -]?){12,}/;

const cardDaySchema = (field: string) =>
  z
    .number(`${field} must be a number`)
    .int(`${field} must be an integer`)
    .min(1, `${field} must be at least 1`)
    .max(31, `${field} must be at most 31`);

const CardFieldsSchema = z.object({
  name: boundedTextSchema(
    'Card name',
    FinanceLimits.CARD_NAME_MAX_LENGTH
  ).refine(
    (name) => !CARD_NUMBER_PATTERN.test(name),
    FinanceMessages.CARD_NAME_HAS_NUMBER
  ),
  lastFourDigits: z
    .string('Last four digits must be a string')
    .trim()
    .regex(/^\d{4}$/, 'Last four digits must be exactly 4 digits'),
  brand: CardBrandSchema,
  closingDay: cardDaySchema('Closing day'),
  dueDay: cardDaySchema('Due day'),
  creditLimit: positiveDecimalSchema('Credit limit').nullable().optional(),
  currency: currencyCodeSchema('Currency').optional()
});

export const CreditCardParamsSchema = z.object({ id: CreditCardIdSchema });

export const CreateCreditCardSchema = CardFieldsSchema.extend({
  creditLimit: positiveDecimalSchema('Credit limit').nullable().default(null),
  currency: currencyCodeSchema('Currency').default(DEFAULT_FINANCE_CURRENCY)
})
  .refine(({ closingDay, dueDay }) => closingDay !== dueDay, {
    path: ['dueDay'],
    message: FinanceMessages.CARD_SAME_DAYS
  })
  .superRefine(requireMinorUnits(['creditLimit']));

export const UpdateCreditCardSchema = z.object({
  ...CardFieldsSchema.partial().shape,
  id: CreditCardIdSchema
});

export const GetCreditCardStatementsSchema = z.object({
  id: CreditCardIdSchema,
  month: calendarMonthSchema('Month').transform(formatCalendarMonth).optional(),
  today: ReferenceDaySchema
});

export const PayCreditCardStatementSchema = z.object({
  id: CreditCardIdSchema,
  month: calendarMonthSchema('Month').transform(formatCalendarMonth),
  currency: currencyCodeSchema('Currency').optional(),
  paidOn: calendarDaySchema('Payment date')
    .refine(
      (day) =>
        differenceInDays(day, utcToday()) <=
        FinanceLimits.REFERENCE_DAY_TOLERANCE_DAYS,
      FinanceMessages.PAYMENT_IN_FUTURE
    )
    .optional(),
  method: PaymentMethodSchema.nullable().default(null),
  notes: boundedTextSchema('Notes', FinanceLimits.NOTES_MAX_LENGTH)
    .nullable()
    .default(null),
  today: ReferenceDaySchema
});
