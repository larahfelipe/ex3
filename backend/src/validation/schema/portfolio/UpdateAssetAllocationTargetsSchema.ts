import { z } from 'zod';

import { addsUpToWhole } from '@/domain/AllocationTargets';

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
    { path: ['targets'], message: 'Each asset must appear at most once' }
  )
  .refine(
    ({ targets }) =>
      targets.length === 0 || addsUpToWhole(targets.map(({ share }) => share)),
    {
      path: ['targets'],
      message: 'Targets must add up to exactly 1, that is 100%',
      when: ({ issues }) => issues.length === 0
    }
  );
