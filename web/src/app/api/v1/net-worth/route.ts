import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { NetWorthSnapshot } from './types';

export const GET = (req: NextRequest) =>
  forwardToApi<NetWorthSnapshot>({
    method: 'get',
    path: '/v1/net-worth',
    searchParams: req.nextUrl.searchParams
  });
