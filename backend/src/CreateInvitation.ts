import { InvitationRepository } from '@/infra/database/InvitationRepository';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { InvitationService } from '@/services/invitation';

const createInvitation = async () => {
  const { code, invitation } = await InvitationService.getInstance(
    InvitationRepository.getInstance()
  ).issue(null);

  process.stdout.write(
    `${code}\nExpires at ${invitation.expiresAt.toISOString()}\n`
  );
};

void createInvitation().finally(() => PrismaClient.getInstance().$disconnect());
