import { z } from 'zod';

import { LocaleSchema } from './LocaleSchema';
import { NewPasswordSchema, SubmittedPasswordSchema } from './PasswordSchema';
import { FirstNameSchema, LastNameSchema } from './PersonNameSchema';
import { ThemeSchema } from './ThemeSchema';

export const UpdateUserSchema = z
  .object({
    firstName: FirstNameSchema.optional(),
    lastName: LastNameSchema.optional(),
    locale: LocaleSchema.optional(),
    theme: ThemeSchema.optional(),
    gettingStartedDismissed: z
      .literal(true, { error: 'gettingStartedDismissed can only be true' })
      .optional(),
    oldPassword: SubmittedPasswordSchema.optional(),
    newPassword: NewPasswordSchema.optional()
  })
  .refine(
    ({ oldPassword, newPassword }) =>
      (oldPassword === undefined) === (newPassword === undefined),
    'Changing the password requires both oldPassword and newPassword'
  )
  .transform(
    ({
      firstName,
      lastName,
      locale,
      theme,
      gettingStartedDismissed,
      oldPassword,
      newPassword
    }) => ({
      firstName,
      lastName,
      locale,
      theme,
      gettingStartedDismissed,
      passwordChange:
        oldPassword !== undefined && newPassword !== undefined
          ? { oldPassword, newPassword }
          : undefined
    })
  );
