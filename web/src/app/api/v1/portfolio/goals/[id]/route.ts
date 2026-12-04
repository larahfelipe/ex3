import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';
import type { WithMessage } from '@/types';

import type { PortfolioGoalResponseData } from '../../types';

type GoalRouteContext = Record<'params', Promise<Record<'id', string>>>;

export const PATCH = async (req: NextRequest, { params }: GoalRouteContext) => {
  const { id } = await params;

  return forwardToApi<PortfolioGoalResponseData>({
    method: 'patch',
    path: `/v1/portfolio/goals/${encodeURIComponent(id)}`,
    payloadFrom: req
  });
};

export const DELETE = async (
  _req: NextRequest,
  { params }: GoalRouteContext
) => {
  const { id } = await params;

  return forwardToApi<WithMessage>({
    method: 'delete',
    path: `/v1/portfolio/goals/${encodeURIComponent(id)}`
  });
};
