import { z } from 'zod';

import { currencyCodeSchema } from '../CurrencyCodeSchema';

export const GetConsolidatedPortfolioSchema = z.object({
  currency: currencyCodeSchema('Currency').optional()
});
