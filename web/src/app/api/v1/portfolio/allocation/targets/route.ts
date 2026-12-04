import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { UpdateAllocationTargetsResponseData } from '../../types';

export const PUT = (req: NextRequest) =>
  forwardToApi<UpdateAllocationTargetsResponseData>({
    method: 'put',
    path: '/v1/portfolio/allocation/targets',
    payloadFrom: req
  });
