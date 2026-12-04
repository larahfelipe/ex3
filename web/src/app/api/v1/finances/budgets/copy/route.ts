import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { CopyBudgetsResponseData } from '../../types';

export const POST = (req: NextRequest) =>
  forwardToApi<CopyBudgetsResponseData>({
    method: 'post',
    path: '/v1/finances/budgets/copy',
    payloadFrom: req
  });
