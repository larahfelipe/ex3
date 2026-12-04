import { z } from 'zod';

import { InstrumentTypes } from '@/config/Constants';
import {
  addsUpToWhole,
  TARGET_SHARE_DECIMALS
} from '@/domain/AllocationTargets';

import { NONZERO_DIGIT } from '../DecimalSchema';
import { InstrumentAttributesSchema } from '../instrument/InstrumentAttributesSchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';

const TARGET_SHARE_PATTERN = new RegExp(
  `^(0(\\.\\d{1,${TARGET_SHARE_DECIMALS}})?|1(\\.0{1,${TARGET_SHARE_DECIMALS}})?)$`
);

const INSTRUMENT_TYPE_COUNT = Object.keys(InstrumentTypes).length;

export const targetShareSchema = z
  .string('Target share must be a decimal string')
  .regex(
    TARGET_SHARE_PATTERN,
    `Target share must be a fraction from 0 to 1 with at most ${TARGET_SHARE_DECIMALS} decimal places`
  )
  .regex(NONZERO_DIGIT, 'Target share must be greater than zero');

export const targetToleranceSchema = z
  .string('Tolerance must be a decimal string')
  .regex(
    TARGET_SHARE_PATTERN,
    `Tolerance must be a fraction from 0 to 1 with at most ${TARGET_SHARE_DECIMALS} decimal places`
  )
  .regex(NONZERO_DIGIT, 'Tolerance must be greater than zero')
  .nullable()
  .optional();

export const UpdateAllocationTargetsSchema = z
  .object({
    ...PortfolioScopeSchema.shape,
    targets: z
      .array(
        z.object({
          type: InstrumentAttributesSchema.shape.type,
          share: targetShareSchema,
          tolerance: targetToleranceSchema
        }),
        'Targets must be a list'
      )
      .max(
        INSTRUMENT_TYPE_COUNT,
        `Targets must name at most ${INSTRUMENT_TYPE_COUNT} asset classes`
      )
  })
  .refine(
    ({ targets }) =>
      new Set(targets.map(({ type }) => type)).size === targets.length,
    { path: ['targets'], message: 'Each asset class must appear at most once' }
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
