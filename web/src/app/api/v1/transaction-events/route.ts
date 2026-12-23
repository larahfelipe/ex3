import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { GetTransactionEventsResponseData } from './types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetTransactionEventsResponseData>({
    method: 'get',
    path: '/v1/transaction-events',
    searchParams: req.nextUrl.searchParams
  });
