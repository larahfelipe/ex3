import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Invitation } from '@/app/api/v1/invitations';
import { queryKeys } from '@/lib/react-query';
import { renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import {
  INVITATIONS_PAGE_SIZE,
  InvitationsSection
} from './invitations-section';

const PENDING: Invitation = {
  id: 'pending',
  codeHint: 'HJKM',
  status: 'PENDING',
  createdAt: '2026-12-28T12:00:00.000Z',
  expiresAt: '2027-01-04T12:00:00.000Z',
  usedAt: null,
  usedByEmail: null
};

const renderSection = (items: Array<Invitation>) =>
  renderWithIntl(
    withQueryData(
      [
        [
          queryKeys.invitationPage({
            page: 1,
            pageSize: INVITATIONS_PAGE_SIZE
          }),
          {
            items,
            page: 1,
            pageSize: INVITATIONS_PAGE_SIZE,
            total: items.length,
            totalPages: 1
          }
        ]
      ],
      withRouter(<InvitationsSection />)
    )
  );

describe('InvitationsSection', () => {
  it('explains what to do before the first invitation', () => {
    const text = textOf(renderSection([]));

    assert.match(text, /Criar convite/);
    assert.match(text, /Nenhum convite ainda/);
  });

  it('offers to revoke an available code and to delete an expired one, but not a used one', () => {
    const text = textOf(
      renderSection([
        PENDING,
        { ...PENDING, id: 'expired', codeHint: 'EXPD', status: 'EXPIRED' },
        {
          ...PENDING,
          id: 'used',
          codeHint: 'DONE',
          status: 'USED',
          usedAt: '2026-12-29T12:00:00.000Z',
          usedByEmail: 'convidado@ex3.app'
        },
        {
          ...PENDING,
          id: 'orphan',
          codeHint: 'GONE',
          status: 'USED',
          usedAt: '2026-12-29T12:00:00.000Z'
        }
      ])
    );

    assert.match(text, /Revogar o convite terminado em HJKM/);
    assert.match(text, /Excluir o convite terminado em EXPD/);
    assert.doesNotMatch(text, /convite terminado em (DONE|GONE)/);
    assert.match(text, /Usado por convidado@ex3\.app/);
    assert.match(text, /Usado por uma conta excluída/);
  });
});
