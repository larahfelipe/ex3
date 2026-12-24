import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { ReorderPortfoliosResponseData } from '../types';

export const PUT = (req: NextRequest) =>
  forwardToApi<ReorderPortfoliosResponseData>({
    method: 'put',
    path: '/v1/portfolios/order',
    payloadFrom: req
  });
