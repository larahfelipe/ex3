import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  generateInvitationCode,
  invitationCodeDigest,
  invitationCodeHint,
  isInvitationCode
} from './InvitationCode';

describe('invitation code', () => {
  it('generates four groups of four unambiguous characters, different each time', () => {
    const codes = Array.from({ length: 200 }, generateInvitationCode);

    for (const code of codes) {
      assert.match(code, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
      assert.ok(isInvitationCode(code), code);
    }

    assert.equal(new Set(codes).size, codes.length);
  });

  it('reads a code whatever its case, spacing or look-alike characters', () => {
    const digest = invitationCodeDigest('0123-1ABC-DEFG-HJKM');

    for (const typed of [
      '01231abcdefghjkm',
      ' 0123 1ABC DEFG HJKM ',
      'O123-IABC-DEFG-HJKM',
      'o123-labc-defg-hjkm'
    ]) {
      assert.ok(isInvitationCode(typed), typed);
      assert.equal(invitationCodeDigest(typed), digest, typed);
    }
  });

  it('refuses text that cannot be a code', () => {
    for (const typed of [
      '',
      '0123-1ABC-DEFG-HJK',
      '0123-1ABC-DEFG-HJKMN',
      '0123-1ABC-DEFG-HJKU',
      '0123-1ABC-DEFG-HJK!'
    ])
      assert.equal(isInvitationCode(typed), false, `"${typed}"`);
  });

  it('hints at a code by its last group', () => {
    assert.equal(invitationCodeHint('0123-1ABC-DEFG-HJKM'), 'HJKM');
  });
});
