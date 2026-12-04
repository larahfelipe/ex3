import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type {
  CreateIncomeResponseData,
  GetIncomesResponseData
} from '../types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetIncomesResponseData>({
    method: 'get',
    path: '/v1/finances/incomes',
    searchParams: req.nextUrl.searchParams
  });

export const POST = (req: NextRequest) =>
  forwardToApi<CreateIncomeResponseData>({
    method: 'post',
    path: '/v1/finances/incomes',
    payloadFrom: req
  });
