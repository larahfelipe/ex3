import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';
import type { WithMessage } from '@/types';

type InvitationRouteContext = Record<'params', Promise<Record<'id', string>>>;

export const DELETE = async (
  _req: NextRequest,
  { params }: InvitationRouteContext
) => {
  const { id } = await params;

  return forwardToApi<WithMessage>({
    method: 'delete',
    path: `/v1/invitations/${encodeURIComponent(id)}`
  });
};
