import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BCB_SGS_SOURCE, BcbSgsProvider } from './BcbSgsProvider';

describe('BcbSgsProvider', () => {
  it('parses official BCB SGS JSON responses for CDI', async () => {
    const requestedUrls: Array<string> = [];
    const provider = BcbSgsProvider.create({
      enabled: true,
      fetch: async (input) => {
        requestedUrls.push(
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        );

        return new Response(
          JSON.stringify([
            { data: '02/01/2026', valor: '0.055131' },
            { data: '05/01/2026', valor: '0.055131' }
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
    });

    const lookup = await provider.getSeries('CDI', {
      from: new Date('2026-01-01T00:00:00.000Z'),
      to: new Date('2026-01-06T00:00:00.000Z')
    });

    assert.equal(lookup.outcome, 'quoted');
    assert.equal(lookup.points.length, 2);
    assert.equal(lookup.points[0].value, '0.055131');
    assert.equal(lookup.points[0].source, BCB_SGS_SOURCE);
    assert.equal(
      lookup.points[0].date.toISOString(),
      '2026-01-02T00:00:00.000Z'
    );
    assert.match(requestedUrls[0], /bcdata\.sgs\.12\/dados/);
  });

  it('returns unavailable and pauses briefly when BCB fails', async () => {
    let calls = 0;
    let currentTime = 1_000;
    const provider = BcbSgsProvider.create({
      enabled: true,
      now: () => currentTime,
      fetch: async () => {
        calls += 1;

        return new Response('error', { status: 503 });
      }
    });

    const range = {
      from: new Date('2026-01-01T00:00:00.000Z'),
      to: new Date('2026-01-05T00:00:00.000Z')
    };

    const first = await provider.getSeries('IPCA', range);
    const second = await provider.getSeries('IPCA', range);

    assert.equal(first.outcome, 'unavailable');
    assert.equal(second.outcome, 'unavailable');
    assert.equal(calls, 1);

    currentTime += 31_000;
    await provider.getSeries('IPCA', range);
    assert.equal(calls, 2);
  });
});
