import { UserMessages } from '@/config';
import type { Locale } from '@/domain/Locale';
import type { User } from '@/domain/models';
import { isDerivedFromEmail } from '@/domain/PasswordPolicy';
import { personNames } from '@/domain/PersonName';
import type { Theme } from '@/domain/Theme';
import { ValidationError } from '@/errors';
import type { Bcrypt } from '@/infra/cryptography';
import type { UserRepository } from '@/infra/database';

export class UpdateUserService {
  private static INSTANCE: UpdateUserService;
  private readonly userRepository: UserRepository;
  private readonly bcrypt: Bcrypt;

  private constructor(userRepository: UserRepository, bcrypt: Bcrypt) {
    this.userRepository = userRepository;
    this.bcrypt = bcrypt;
  }

  static getInstance(userRepository: UserRepository, bcrypt: Bcrypt) {
    if (!UpdateUserService.INSTANCE)
      UpdateUserService.INSTANCE = new UpdateUserService(
        userRepository,
        bcrypt
      );

    return UpdateUserService.INSTANCE;
  }

  async execute({
    user,
    firstName,
    lastName,
    locale,
    theme,
    gettingStartedDismissed,
    passwordChange
  }: UpdateUserService.DTO): Promise<UpdateUserService.Result> {
    if (passwordChange) {
      if (isDerivedFromEmail(passwordChange.newPassword, user.email))
        throw new ValidationError(UserMessages.PASSWORD_DERIVED_FROM_EMAIL, [
          {
            path: 'newPassword',
            message: UserMessages.PASSWORD_DERIVED_FROM_EMAIL
          }
        ]);

      const isPasswordValid = await this.bcrypt.compare(
        passwordChange.oldPassword,
        user.password
      );

      if (!isPasswordValid)
        throw new ValidationError(UserMessages.INVALID_PASSWORD);
    }

    const updatedUser = await this.userRepository.update({
      id: user.id,
      names:
        firstName === undefined && lastName === undefined
          ? null
          : personNames(
              firstName ?? user.firstName,
              lastName === undefined ? user.lastName : lastName
            ),
      locale: locale ?? null,
      theme: theme ?? null,
      gettingStartedDismissed: gettingStartedDismissed ?? null,
      password: passwordChange?.newPassword ?? null
    });

    return {
      user: updatedUser,
      message: UserMessages.UPDATED
    };
  }
}

namespace UpdateUserService {
  export type DTO = {
    user: User;
    firstName?: string;
    lastName?: string | null;
    locale?: Locale;
    theme?: Theme;
    gettingStartedDismissed?: true;
    passwordChange?: Record<'oldPassword' | 'newPassword', string>;
  };
  export type Result = {
    user: Omit<User, 'password' | 'isAdmin' | 'sessionVersion' | 'portfolios'>;
    message: string;
  };
}
