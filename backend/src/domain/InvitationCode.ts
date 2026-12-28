import { createHash, randomBytes } from 'node:crypto';

/** Crockford's base 32, which leaves out I, L, O and U. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 16;
const GROUP_PATTERN = /.{4}(?=.)/g;
const HINT_LENGTH = 4;

const CODE_PATTERN = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);

const normalized = (code: string) =>
  code
    .replace(/[\s-]/g, '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');

export const isInvitationCode = (code: string) =>
  CODE_PATTERN.test(normalized(code));

/** The code carries 80 random bits, so an unsalted digest cannot be guessed. */
export const invitationCodeDigest = (code: string) =>
  createHash('sha256').update(normalized(code)).digest('base64url');

export const generateInvitationCode = () => {
  const code = Array.from(randomBytes(CODE_LENGTH), (byte) =>
    ALPHABET.charAt(byte % ALPHABET.length)
  ).join('');

  return code.replace(GROUP_PATTERN, '$&-');
};

export const invitationCodeHint = (code: string) => code.slice(-HINT_LENGTH);
