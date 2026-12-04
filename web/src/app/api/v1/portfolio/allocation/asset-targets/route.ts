import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { UpdateAssetAllocationTargetsResponseData } from '../../types';

export const PUT = (req: NextRequest) =>
  forwardToApi<UpdateAssetAllocationTargetsResponseData>({
    method: 'put',
    path: '/v1/portfolio/allocation/asset-targets',
    payloadFrom: req
  });
