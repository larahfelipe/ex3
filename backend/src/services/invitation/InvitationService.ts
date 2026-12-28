import { InvitationMessages, InvitationPolicy } from '@/config/Constants';
import {
  generateInvitationCode,
  invitationCodeDigest,
  invitationCodeHint
} from '@/domain/InvitationCode';
import type { Invitation, User } from '@/domain/models';
import { AuthorizationError, ConflictError, NotFoundError } from '@/errors';
import type { InvitationRepository } from '@/infra/database';
import type { Page } from '@/interfaces';

type Caller = Pick<User, 'id' | 'isAdmin'>;

export class InvitationService {
  private static INSTANCE: InvitationService;
  private readonly invitationRepository: InvitationRepository;

  private constructor(invitationRepository: InvitationRepository) {
    this.invitationRepository = invitationRepository;
  }

  static getInstance(invitationRepository: InvitationRepository) {
    if (!InvitationService.INSTANCE)
      InvitationService.INSTANCE = new InvitationService(invitationRepository);

    return InvitationService.INSTANCE;
  }

  async getAll(
    caller: Caller,
    requestedPage: Record<'page' | 'pageSize', number>
  ): Promise<Page<Invitation>> {
    if (!caller.isAdmin) throw new AuthorizationError();

    return this.invitationRepository.getAll(requestedPage);
  }

  async create(caller: Caller) {
    if (!caller.isAdmin) throw new AuthorizationError();

    return {
      ...(await this.issue(caller.id)),
      message: InvitationMessages.CREATED
    };
  }

  async issue(issuedById: User['id'] | null) {
    const code = generateInvitationCode();
    const invitation = await this.invitationRepository.add({
      codeDigest: invitationCodeDigest(code),
      codeHint: invitationCodeHint(code),
      expiresAt: new Date(Date.now() + InvitationPolicy.LIFETIME_MS),
      issuedById
    });

    return { invitation, code };
  }

  async revoke(caller: Caller, id: Invitation['id']) {
    if (!caller.isAdmin) throw new AuthorizationError();

    const outcome = await this.invitationRepository.deleteUnused(id);

    if (outcome === 'NOT_FOUND')
      throw new NotFoundError(InvitationMessages.NOT_FOUND);
    if (outcome === 'USED')
      throw new ConflictError(InvitationMessages.ALREADY_USED);

    return { message: InvitationMessages.REVOKED };
  }
}
