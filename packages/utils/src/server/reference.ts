import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';

export const REFERENCE_HEADER = 'x-request-id';

// It is written to the log, so nothing else gets in.
const GIVEN = /^[\dA-Za-z-]{8,64}$/;

const storage = new AsyncLocalStorage<string>();

/** The number a proxy in front of the app gave this request, or a new one. */
export const referenceFor = (headers: Headers) => {
  const given = headers.get(REFERENCE_HEADER) ?? '';
  return GIVEN.test(given) ? given : randomBytes(6).toString('hex');
};

export const runWithReference = <T>(reference: string, run: () => T): T =>
  storage.run(reference, run);

/** The number of the request that is being answered, if any. An error on a screen shows it, and both servers' logs have it. */
export const currentReference = () => storage.getStore();
