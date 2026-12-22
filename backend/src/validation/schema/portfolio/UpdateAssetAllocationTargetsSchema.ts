import { z } from 'zod';

import { AssetSymbolSchema } from '../asset/AssetSymbolSchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';
import {
  targetShareSchema,
  targetToleranceSchema
} from './UpdateAllocationTargetsSchema';

const MAX_ASSET_TARGETS = 100;

export const UpdateAssetAllocationTargetsSchema = z
  .object({
    ...PortfolioScopeSchema.shape,
    targets: z
      .array(
        z.object({
          symbol: AssetSymbolSchema,
          share: targetShareSchema,
          tolerance: targetToleranceSchema
        }),
        'Targets must be a list'
      )
      .max(
        MAX_ASSET_TARGETS,
        `Targets must name at most ${MAX_ASSET_TARGETS} assets`
      )
  })
  .refine(
    ({ targets }) =>
      new Set(targets.map(({ symbol }) => symbol)).size === targets.length,
    { path: ['targets'], error: 'Each asset must appear at most once' }
  );
