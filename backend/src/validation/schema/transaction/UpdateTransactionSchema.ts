import { z } from 'zod';

import {
  normalizeTransactionEntry,
  requireUnitPriceUnlessZeroPriceAllowed,
  TransactionEntrySchema
} from './TransactionEntrySchema';
import { TransactionIdSchema } from './TransactionIdSchema';

export const UpdateTransactionSchema = z
  .object({
    id: TransactionIdSchema,
    ...TransactionEntrySchema.shape
  })
  .superRefine(requireUnitPriceUnlessZeroPriceAllowed)
  .transform(normalizeTransactionEntry);
