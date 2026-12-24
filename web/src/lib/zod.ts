import { config } from 'zod/v4/core';

/**
 * Before compiling an object schema, zod probes once whether `new Function` is
 * allowed. The CSP has no `'unsafe-eval'`, so in the browser the probe fails and
 * is reported as a violation, though zod catches the error and parses without
 * compiling. Turning compilation off skips the probe and changes nothing else.
 *
 * zod reads the flag when a schema is built, so every module imports zod from
 * here (`import * as z from '@/lib/zod'`) and the flag is set before its first
 * schema. `package.json` lists this file in `sideEffects`, or the bundler
 * would skip it and drop the call; `export *` keeps the unused parts of zod out
 * of the bundle, which re-exporting the `z` namespace would not.
 */
config({ jitless: true });

export * from 'zod';
