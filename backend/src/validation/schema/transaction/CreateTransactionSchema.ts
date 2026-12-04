import { z } from 'zod';

import { AssetSymbolSchema } from '../asset/AssetSymbolSchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';
import {
  normalizeTransactionEntry,
  requireUnitPriceUnlessZeroPriceAllowed,
  TransactionEntrySchema
} from './TransactionEntrySchema';

export const CreateTransactionSchema = z
  .object({
    ...PortfolioScopeSchema.shape,
    ...TransactionEntrySchema.shape,
    assetSymbol: AssetSymbolSchema
  })
  .superRefine(requireUnitPriceUnlessZeroPriceAllowed)
  .transform(normalizeTransactionEntry);
