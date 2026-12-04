import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { GetConsolidatedPortfolioResponseData } from '../../portfolio/types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetConsolidatedPortfolioResponseData>({
    method: 'get',
    path: '/v1/portfolios/consolidated',
    searchParams: req.nextUrl.searchParams
  });
