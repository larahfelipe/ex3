import type { Translator } from '@/i18n/translator';
import * as z from '@/lib/zod';

const INVITATION_CODE_PATTERN = /^[0-9A-Z]{16}$/;

export const invitationCodeSchemaFor = (t: Translator<'validation'>) =>
  z
    .string()
    .trim()
    .min(1, t('invitationCode.required'))
    .refine(
      (code) =>
        INVITATION_CODE_PATTERN.test(code.replace(/[\s-]/g, '').toUpperCase()),
      t('invitationCode.malformed')
    );
