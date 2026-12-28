import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { translatorOf } from '@/i18n/translator';

import { invitationCodeSchemaFor } from './invitation-code';

const schema = invitationCodeSchemaFor(translatorOf('pt-BR', 'validation'));

const issueOf = (code: string) =>
  schema.safeParse(code).error?.issues[0]?.message;

describe('invitation code field', () => {
  it('accepts a code however it was typed', () => {
    for (const code of [
      '0123-1ABC-DEFG-HJKM',
      ' 0123 1abc defg hjkm ',
      '01231ABCDEFGHJKM'
    ])
      assert.equal(issueOf(code), undefined, code);
  });

  it('asks for a missing code and explains an incomplete one', () => {
    assert.equal(issueOf('  '), 'Informe o código de convite');
    assert.equal(issueOf('0123-1ABC'), 'O código tem 16 letras e números');
  });
});
