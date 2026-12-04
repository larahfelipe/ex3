import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { GetAllocationContributionResponseData } from '../../types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetAllocationContributionResponseData>({
    method: 'get',
    path: '/v1/portfolio/allocation/contribution',
    searchParams: req.nextUrl.searchParams
  });
