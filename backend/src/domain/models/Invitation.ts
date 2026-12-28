export type InvitationStatus = 'PENDING' | 'USED' | 'EXPIRED';

export type Invitation = {
  id: string;
  codeHint: string;
  status: InvitationStatus;
  createdAt: Date;
  expiresAt: Date;
  usedAt: Date | null;
  usedByEmail: string | null;
};
