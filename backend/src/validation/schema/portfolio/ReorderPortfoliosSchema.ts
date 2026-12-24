import { z } from 'zod';

export const ReorderPortfoliosSchema = z.object({
  portfolioIds: z
    .array(
      z.uuid('Portfolio id must be a UUID'),
      'Portfolio ids must be a list'
    )
    .min(1, 'Portfolio ids must name at least one portfolio')
    .refine((ids) => new Set(ids).size === ids.length, {
      error: 'Each portfolio must appear at most once'
    })
});
