import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GetCurrentUserResponseData } from '@/app/api/v1/user';
import { queryKeys } from '@/lib/react-query';
import { renderWithIntl, textOf } from '@/test/intl';
import { withLocaleSwitch } from '@/test/locale-switch';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { AccountMenu, initialsOf } from './account-menu';
import { SignOutButton } from './sign-out-button';

const userOf = (
  firstName: string | null,
  lastName: string | null
): GetCurrentUserResponseData => ({
  user: {
    id: '7d1f0c52-3b8e-4d8a-9a51-2f0d3c6b9e10',
    email: 'holder@example.com',
    firstName,
    lastName,
    name: [firstName, lastName].filter(Boolean).join(' ') || null,
    locale: 'pt-BR',
    theme: 'light',
    gettingStartedDismissed: false,
    isAdmin: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
});

const menuOf = (
  placement: 'header' | 'sidebar',
  user?: GetCurrentUserResponseData
) =>
  renderWithIntl(
    withRouter(
      withQueryData(
        user === undefined ? [] : [[queryKeys.currentUser(), user]],
        withLocaleSwitch(
          placement === 'header' ? (
            <AccountMenu placement="header" />
          ) : (
            <AccountMenu placement="sidebar" navigationState="expanded" />
          )
        )
      )
    )
  );

describe('account initials', () => {
  it('takes the first letter of the first and the last name, in capitals', () => {
    assert.equal(
      initialsOf({ firstName: 'fixture', lastName: 'holder' }),
      'FH'
    );
  });

  it('takes one letter when there is no last name', () => {
    assert.equal(initialsOf({ firstName: 'Ana', lastName: null }), 'A');
    assert.equal(initialsOf({ firstName: 'Ana', lastName: '  ' }), 'A');
  });

  it('keeps an accented or astral first letter whole', () => {
    assert.equal(initialsOf({ firstName: 'élio', lastName: 'Ávila' }), 'ÉÁ');
    assert.equal(initialsOf({ firstName: '𝒜da', lastName: null }), '𝒜');
  });

  it('has none without a first name, so the icon stands in', () => {
    assert.equal(
      initialsOf({ firstName: null, lastName: 'Holder' }),
      undefined
    );
    assert.equal(initialsOf({ firstName: ' ', lastName: null }), undefined);
  });
});

describe('the account menu', () => {
  it('opens a menu from a trigger named for the account, with the initials hidden from a screen reader', () => {
    const markup = menuOf('header', userOf('Fixture', 'Holder'));

    assert.match(markup, /aria-haspopup="menu"/);
    assert.match(markup, /aria-expanded="false"/);
    assert.match(markup, /<span aria-hidden="true"[^>]*>FH<\/span>/);
    assert.match(markup, /<span class="sr-only">Minha conta<\/span>/);
  });

  it('shows an icon in place of the initials until the account loads', () => {
    const markup = menuOf('header');

    assert.match(
      markup,
      /<span aria-hidden="true"[^>]*><svg[^>]*lucide-circle-user-round/
    );
    assert.equal(textOf(markup), 'Minha conta');
  });

  it('names the account and its holder in the side navigation', () => {
    const markup = menuOf('sidebar', userOf('Fixture', 'Holder'));

    assert.match(markup, /aria-haspopup="menu"/);
    assert.equal(textOf(markup), 'FHMinha contaFixture Holder');
  });

  it('signs out only from inside the menu, never from the closed trigger', () => {
    for (const placement of ['header', 'sidebar'] as const)
      assert.doesNotMatch(
        textOf(menuOf(placement, userOf('Fixture', 'Holder'))),
        /Sair/
      );
  });
});

describe('the sign out button of the side navigation', () => {
  it('is a button named for what it does, ready to press', () => {
    const markup = renderWithIntl(
      withRouter(withQueryData([], withLocaleSwitch(<SignOutButton />)))
    );

    assert.match(markup, /^<button type="button" aria-disabled="false"/);
    assert.equal(textOf(markup), 'Sair');
  });
});
