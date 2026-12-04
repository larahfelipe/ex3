import { z } from 'zod';

import { currencyCodeSchema } from '../CurrencyCodeSchema';
import { ReferenceDaySchema } from '../finance/FinanceFieldSchemas';

export const GetNetWorthSchema = z.object({
  currency: currencyCodeSchema('Currency').optional(),
  today: ReferenceDaySchema
});
