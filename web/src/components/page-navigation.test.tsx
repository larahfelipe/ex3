import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { translatorOf } from '@/i18n/translator';
import { renderWithIntl, textOf } from '@/test/intl';

import { PageNavigation } from './page-navigation';

const pageNavigation = (page: number, detail?: string) =>
  renderWithIntl(
    <PageNavigation
      label="Páginas de contas"
      page={page}
      totalPages={5}
      detail={detail}
      onPageChange={() => undefined}
    />
  );

describe('page navigation', () => {
  it('names the position, and each step by its label alone', () => {
    const markup = pageNavigation(2);

    assert.match(markup, /aria-label="Páginas de contas"/);
    assert.equal(textOf(markup), 'Página 2 de 5');
    assert.deepEqual(
      [...markup.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map(
        ([, stepLabel]) => stepLabel
      ),
      ['Página anterior', 'Próxima página']
    );
  });

  it('adds the range shown to the position', () => {
    const range = translatorOf('pt-BR', 'bills')('range', {
      first: 21,
      last: 40,
      total: 1234
    });

    assert.match(textOf(pageNavigation(2, range)), /Página 2 de 5\u00a0· /);
    assert.ok(textOf(pageNavigation(2, range)).includes(range));
  });

  it('leaves the first page’s previous step unavailable', () => {
    const steps = [...pageNavigation(1).matchAll(/aria-disabled="(\w+)"/g)];

    assert.deepEqual(
      steps.map(([, disabled]) => disabled),
      ['true', 'false']
    );
  });
});
