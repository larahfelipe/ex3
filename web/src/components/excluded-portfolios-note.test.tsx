import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderWithIntl, textOf } from '@/test/intl';

import { ExcludedPortfoliosNote } from './excluded-portfolios-note';

describe('ExcludedPortfoliosNote', () => {
  it('says nothing while every portfolio counts', () => {
    assert.equal(
      renderWithIntl(<ExcludedPortfoliosNote portfolios={[]} />),
      ''
    );
  });

  it('names the portfolios left out and links to their settings', () => {
    const one = renderWithIntl(
      <ExcludedPortfoliosNote portfolios={[{ id: 'p-2', name: 'Cripto' }]} />
    );

    assert.equal(
      textOf(one),
      'A carteira Cripto fica fora desta soma pelas configurações dela. Ver carteiras'
    );
    assert.match(one, /<a [^>]*href="\/portfolios"[^>]*>Ver carteiras<\/a>/);

    const many = renderWithIntl(
      <ExcludedPortfoliosNote
        portfolios={[
          { id: 'p-2', name: 'Cripto' },
          { id: 'p-3', name: 'Exterior' }
        ]}
      />,
      'en-US'
    );

    assert.equal(
      textOf(many),
      'The portfolios Cripto and Exterior are left out of this total by their settings. See portfolios'
    );
  });
});
