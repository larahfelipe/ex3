import type { Page, WithId, WithMessage } from '@/types';

export type InvitationStatus = 'PENDING' | 'USED' | 'EXPIRED';

export type Invitation = WithId & {
  codeHint: string;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  usedByEmail: string | null;
};

export type GetInvitationsResponseData = Page<Invitation>;

export type CreateInvitationResponseData = WithMessage &
  Record<'invitation', Invitation> &
  Record<'code', string>;
