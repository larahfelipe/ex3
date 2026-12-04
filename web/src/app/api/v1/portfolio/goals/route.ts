import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type {
  GetPortfolioGoalsResponseData,
  PortfolioGoalResponseData
} from '../types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetPortfolioGoalsResponseData>({
    method: 'get',
    path: '/v1/portfolio/goals',
    searchParams: req.nextUrl.searchParams
  });

export const POST = (req: NextRequest) =>
  forwardToApi<PortfolioGoalResponseData>({
    method: 'post',
    path: '/v1/portfolio/goals',
    payloadFrom: req
  });
