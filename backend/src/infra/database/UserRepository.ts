import { envs } from '@/config';
import type { Portfolio, User } from '@/domain/models';
import { portfolioNameKey } from '@/domain/PortfolioName';

import { Bcrypt } from '../cryptography';
import { isRedeemable } from './InvitationRepository';
import { PrismaClient } from './PrismaClient';

const CREDENTIAL_COLUMNS = { password: true, sessionVersion: true } as const;

class InvitationNotRedeemableError extends Error {}

export class UserRepository {
  private static INSTANCE: UserRepository;
  private prismaClient: PrismaClient;
  private bcrypt: Bcrypt;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
    this.bcrypt = Bcrypt.getInstance(envs.bcryptSalt);
  }

  static getInstance() {
    if (!UserRepository.INSTANCE)
      UserRepository.INSTANCE = new UserRepository();

    return UserRepository.INSTANCE;
  }

  async getAll(params: UserRepository.GetAllParams) {
    const { page, pageSize } = params;

    const [total, items] = await Promise.all([
      this.prismaClient.user.count(),
      this.prismaClient.user.findMany({
        omit: CREDENTIAL_COLUMNS,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);

    return {
      items,
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }

  async getByEmail(email: string) {
    return this.prismaClient.user.findUnique({
      where: { email }
    });
  }

  async getById(id: string) {
    return this.prismaClient.user.findUnique({
      where: { id }
    });
  }

  async getProfile(id: string) {
    return this.prismaClient.user.findUnique({
      where: { id },
      omit: CREDENTIAL_COLUMNS
    });
  }

  async add(params: UserRepository.AddParams) {
    const { portfolio, invitationCodeDigest, ...account } = params;
    const hashedPassword = await this.bcrypt.hash(account.password);

    try {
      return await this.prismaClient.$transaction(async (transactionClient) => {
        const user = await transactionClient.user.create({
          data: {
            ...account,
            password: hashedPassword,
            portfolios: {
              create: {
                ...portfolio,
                nameKey: portfolioNameKey(portfolio.name),
                isMain: true
              }
            }
          },
          omit: { password: true, isAdmin: true }
        });

        const usedAt = new Date();
        const { count } = await transactionClient.invitation.updateMany({
          where: { codeDigest: invitationCodeDigest, ...isRedeemable(usedAt) },
          data: { usedAt, usedById: user.id }
        });

        if (count === 0) throw new InvitationNotRedeemableError();

        return user;
      });
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error)) return 'EMAIL_TAKEN';
      if (error instanceof InvitationNotRedeemableError)
        return 'INVITATION_NOT_REDEEMABLE';

      throw error;
    }
  }

  async update(params: UserRepository.UpdateParams) {
    const { id, names, locale, theme, gettingStartedDismissed, password } =
      params;

    return this.prismaClient.user.update({
      where: { id },
      data: {
        ...names,
        ...(locale && { locale }),
        ...(theme && { theme }),
        ...(gettingStartedDismissed && { gettingStartedDismissed }),
        ...(password && {
          password: await this.bcrypt.hash(password),
          sessionVersion: { increment: 1 }
        })
      },
      omit: CREDENTIAL_COLUMNS
    });
  }

  /**
   * Rehashes at the configured cost only while the stored digest is still the
   * one the sign-in verified, so a password changed meanwhile is kept.
   */
  async rehashPassword(id: string, verifiedDigest: string, password: string) {
    await this.prismaClient.user.updateMany({
      where: { id, password: verifiedDigest },
      data: { password: await this.bcrypt.hash(password) }
    });
  }

  async rotateSessionVersion(id: string) {
    const { sessionVersion } = await this.prismaClient.user.update({
      where: { id },
      data: { sessionVersion: { increment: 1 } },
      select: { sessionVersion: true }
    });

    return sessionVersion;
  }

  async delete(id: string) {
    const ownedByUser = { portfolio: { userId: id } };

    await this.prismaClient.runSerializable(async (transactionClient) => {
      await transactionClient.transactionEvent.deleteMany({
        where: ownedByUser
      });
      await transactionClient.transaction.deleteMany({ where: ownedByUser });
      await transactionClient.position.deleteMany({ where: ownedByUser });
      await transactionClient.transactionImport.deleteMany({
        where: ownedByUser
      });
      await transactionClient.allocationTarget.deleteMany({
        where: ownedByUser
      });
      await transactionClient.assetAllocationTarget.deleteMany({
        where: ownedByUser
      });
      await transactionClient.portfolioGoal.deleteMany({
        where: ownedByUser
      });
      await transactionClient.marketQuote.deleteMany({
        where: { instrument: { ownerId: id } }
      });
      await transactionClient.fixedIncomeSpec.deleteMany({
        where: { instrument: { ownerId: id } }
      });
      await transactionClient.instrumentAlias.deleteMany({
        where: { OR: [{ userId: id }, { instrument: { ownerId: id } }] }
      });
      await transactionClient.instrument.deleteMany({ where: { ownerId: id } });
      await transactionClient.portfolio.deleteMany({ where: { userId: id } });
      await transactionClient.financeEvent.deleteMany({
        where: { userId: id }
      });
      await transactionClient.expensePayment.deleteMany({
        where: { userId: id }
      });
      await transactionClient.expense.deleteMany({ where: { userId: id } });
      await transactionClient.installmentPlan.deleteMany({
        where: { userId: id }
      });
      await transactionClient.recurringExpense.deleteMany({
        where: { userId: id }
      });
      await transactionClient.incomeReceipt.deleteMany({
        where: { userId: id }
      });
      await transactionClient.incomeEntry.deleteMany({
        where: { userId: id }
      });
      await transactionClient.recurringIncome.deleteMany({
        where: { userId: id }
      });
      await transactionClient.categoryBudget.deleteMany({
        where: { userId: id }
      });
      await transactionClient.creditCard.deleteMany({ where: { userId: id } });
      await transactionClient.financeSettings.deleteMany({
        where: { userId: id }
      });
      await transactionClient.financeNotificationMark.deleteMany({
        where: { userId: id }
      });
      await transactionClient.invitation.deleteMany({
        where: { issuedById: id, usedAt: null }
      });
      await transactionClient.invitation.updateMany({
        where: { issuedById: id },
        data: { issuedById: null }
      });
      await transactionClient.invitation.updateMany({
        where: { usedById: id },
        data: { usedById: null }
      });
      await transactionClient.user.deleteMany({ where: { id } });
    });
  }
}

namespace UserRepository {
  export type GetAllParams = Record<'page' | 'pageSize', number>;
  export type AddParams = Pick<
    User,
    'name' | 'firstName' | 'lastName' | 'email' | 'password'
  > &
    Record<'portfolio', Pick<Portfolio, 'name' | 'baseCurrency'>> &
    Record<'invitationCodeDigest', string>;
  export type UpdateParams = Pick<User, 'id'> & {
    names: Pick<User, 'name' | 'firstName' | 'lastName'> | null;
    locale: User['locale'];
    theme: User['theme'];
    gettingStartedDismissed: true | null;
    password: string | null;
  };
}
