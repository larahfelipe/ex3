import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { GetCashFlowResponseData } from '../types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetCashFlowResponseData>({
    method: 'get',
    path: '/v1/finances/cash-flow',
    searchParams: req.nextUrl.searchParams
  });
