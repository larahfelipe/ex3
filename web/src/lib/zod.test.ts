import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import * as z from './zod';

describe('z', () => {
  it('parses an object without probing whether eval is allowed', () => {
    const original = globalThis.Function;
    let constructed = 0;

    globalThis.Function = new Proxy(original, {
      construct: (target, args: Array<string>) => {
        constructed += 1;

        return Reflect.construct(target, args);
      }
    });

    try {
      assert.deepEqual(z.object({ name: z.string() }).parse({ name: 'x' }), {
        name: 'x'
      });
    } finally {
      globalThis.Function = original;
    }

    assert.equal(constructed, 0);
  });

  it('is kept by the bundler, which would drop the config call of a module it takes for pure', () => {
    const { sideEffects } = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
    ) as { sideEffects: Array<string> };

    assert.ok(sideEffects.includes('./src/lib/zod.ts'));
  });
});
