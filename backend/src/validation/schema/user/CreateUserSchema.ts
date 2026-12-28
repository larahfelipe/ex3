import { z } from 'zod';

import { InvitationMessages, UserMessages } from '@/config/Constants';
import { isInvitationCode } from '@/domain/InvitationCode';
import { isDerivedFromEmail } from '@/domain/PasswordPolicy';

import { CreatePortfolioSchema } from '../portfolio/CreatePortfolioSchema';
import { NewPasswordSchema } from './PasswordSchema';
import { FirstNameSchema, LastNameSchema } from './PersonNameSchema';

export const CreateUserSchema = z
  .object({
    firstName: FirstNameSchema.optional(),
    lastName: LastNameSchema.optional(),
    email: z
      .email('Email must be a valid email')
      .min(3, 'Email must have at least 3 characters')
      .max(255, 'Email must have at most 255 characters')
      .transform((value) => value.trim().toLowerCase()),
    password: NewPasswordSchema,
    baseCurrency: CreatePortfolioSchema.shape.baseCurrency,
    portfolioName: CreatePortfolioSchema.shape.name.optional(),
    invitationCode: z
      .string(InvitationMessages.INVALID_CODE)
      .refine(isInvitationCode, InvitationMessages.INVALID_CODE)
  })
  .superRefine(({ email, password }, ctx) => {
    if (isDerivedFromEmail(password, email))
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: UserMessages.PASSWORD_DERIVED_FROM_EMAIL
      });
  });
