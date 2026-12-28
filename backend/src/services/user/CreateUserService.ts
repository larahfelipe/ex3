import { InvitationMessages, UserMessages } from '@/config';
import { invitationCodeDigest } from '@/domain/InvitationCode';
import type { Portfolio, User } from '@/domain/models';
import { personNames } from '@/domain/PersonName';
import { ConflictError, ValidationError } from '@/errors';
import type { Jwt } from '@/infra/cryptography';
import type { InvitationRepository, UserRepository } from '@/infra/database';

const FIRST_PORTFOLIO_NAME = 'Main';

const invalidInvitationCode = () =>
  new ValidationError(InvitationMessages.INVALID_CODE, [
    { path: 'invitationCode', message: InvitationMessages.INVALID_CODE }
  ]);

export class CreateUserService {
  private static INSTANCE: CreateUserService;
  private readonly userRepository: UserRepository;
  private readonly invitationRepository: InvitationRepository;
  private readonly jwt: Jwt;

  private constructor(
    userRepository: UserRepository,
    invitationRepository: InvitationRepository,
    jwt: Jwt
  ) {
    this.userRepository = userRepository;
    this.invitationRepository = invitationRepository;
    this.jwt = jwt;
  }

  static getInstance(
    userRepository: UserRepository,
    invitationRepository: InvitationRepository,
    jwt: Jwt
  ) {
    if (!CreateUserService.INSTANCE)
      CreateUserService.INSTANCE = new CreateUserService(
        userRepository,
        invitationRepository,
        jwt
      );

    return CreateUserService.INSTANCE;
  }

  async execute({
    firstName,
    lastName,
    email,
    password,
    baseCurrency,
    portfolioName,
    invitationCode
  }: CreateUserService.DTO): Promise<CreateUserService.Result> {
    const codeDigest = invitationCodeDigest(invitationCode);

    if (!(await this.invitationRepository.isRedeemable(codeDigest)))
      throw invalidInvitationCode();

    const account = await this.userRepository.add({
      email,
      password,
      ...personNames(firstName ?? null, lastName ?? null),
      portfolio: { name: portfolioName ?? FIRST_PORTFOLIO_NAME, baseCurrency },
      invitationCodeDigest: codeDigest
    });

    if (account === 'EMAIL_TAKEN')
      throw new ConflictError(UserMessages.ALREADY_EXISTS);
    if (account === 'INVITATION_NOT_REDEEMABLE') throw invalidInvitationCode();

    const { sessionVersion, ...newUser } = account;

    const accessToken = await this.jwt.encrypt({
      sub: newUser.id,
      sessionVersion
    });

    return {
      user: { ...newUser, accessToken },
      message: UserMessages.CREATED
    };
  }
}

namespace CreateUserService {
  export type DTO = Pick<User, 'email' | 'password'> &
    Pick<Portfolio, 'baseCurrency'> &
    Partial<Pick<User, 'firstName' | 'lastName'>> &
    Partial<Record<'portfolioName', Portfolio['name']>> &
    Record<'invitationCode', string>;
  export type Result = {
    user: Omit<User, 'password' | 'isAdmin' | 'sessionVersion' | 'portfolios'> &
      Record<'accessToken', string>;
    message: string;
  };
}
