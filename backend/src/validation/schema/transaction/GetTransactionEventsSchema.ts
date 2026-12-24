import { z } from 'zod';

import { AssetSymbolSchema } from '../asset/AssetSymbolSchema';
import { PageQuerySchema } from '../PaginationQuerySchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';

export const GetTransactionEventsQuerySchema = z.object({
  ...PortfolioScopeSchema.shape,
  ...PageQuerySchema.shape,
  symbol: AssetSymbolSchema
});
