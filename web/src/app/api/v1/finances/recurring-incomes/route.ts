import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type {
  CreateIncomeResponseData,
  GetRecurringIncomesResponseData
} from '../types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetRecurringIncomesResponseData>({
    method: 'get',
    path: '/v1/finances/recurring-incomes',
    searchParams: req.nextUrl.searchParams
  });

export const POST = (req: NextRequest) =>
  forwardToApi<CreateIncomeResponseData>({
    method: 'post',
    path: '/v1/finances/recurring-incomes',
    payloadFrom: req
  });
