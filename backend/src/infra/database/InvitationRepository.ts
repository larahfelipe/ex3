import type { Prisma } from '@prisma/client';

import type { Invitation, InvitationStatus, User } from '@/domain/models';

import { PrismaClient } from './PrismaClient';

export const isRedeemable = (now: Date) =>
  ({
    usedAt: null,
    expiresAt: { gt: now }
  }) satisfies Prisma.InvitationWhereInput;

const LISTED_COLUMNS = {
  id: true,
  codeHint: true,
  createdAt: true,
  expiresAt: true,
  usedAt: true,
  usedBy: { select: { email: true } }
} as const satisfies Prisma.InvitationSelect;

type InvitationRow = Prisma.InvitationGetPayload<{
  select: typeof LISTED_COLUMNS;
}>;

const statusOf = (
  { usedAt, expiresAt }: Pick<InvitationRow, 'usedAt' | 'expiresAt'>,
  now: Date
): InvitationStatus => {
  if (usedAt !== null) return 'USED';

  return expiresAt > now ? 'PENDING' : 'EXPIRED';
};

const toInvitation = (
  { usedBy, ...row }: InvitationRow,
  now: Date
): Invitation => ({
  ...row,
  status: statusOf(row, now),
  usedByEmail: usedBy?.email ?? null
});

export class InvitationRepository {
  private static INSTANCE: InvitationRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!InvitationRepository.INSTANCE)
      InvitationRepository.INSTANCE = new InvitationRepository();

    return InvitationRepository.INSTANCE;
  }

  async getAll({ page, pageSize }: InvitationRepository.GetAllParams) {
    const [total, rows] = await Promise.all([
      this.prismaClient.invitation.count(),
      this.prismaClient.invitation.findMany({
        select: LISTED_COLUMNS,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);
    const now = new Date();

    return {
      items: rows.map((row) => toInvitation(row, now)),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }

  async isRedeemable(codeDigest: string) {
    const invitation = await this.prismaClient.invitation.findFirst({
      where: { codeDigest, ...isRedeemable(new Date()) },
      select: { id: true }
    });

    return invitation !== null;
  }

  async add(params: InvitationRepository.AddParams) {
    const row = await this.prismaClient.invitation.create({
      data: params,
      select: LISTED_COLUMNS
    });

    return toInvitation(row, new Date());
  }

  async deleteUnused(id: string): Promise<'DELETED' | 'USED' | 'NOT_FOUND'> {
    const { count } = await this.prismaClient.invitation.deleteMany({
      where: { id, usedAt: null }
    });

    if (count > 0) return 'DELETED';

    const used = await this.prismaClient.invitation.findUnique({
      where: { id },
      select: { id: true }
    });

    return used === null ? 'NOT_FOUND' : 'USED';
  }
}

namespace InvitationRepository {
  export type GetAllParams = Record<'page' | 'pageSize', number>;
  export type AddParams = Record<'codeDigest' | 'codeHint', string> &
    Pick<Invitation, 'expiresAt'> &
    Record<'issuedById', User['id'] | null>;
}
