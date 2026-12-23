/** bun examples/errors.ts — the two error-handling styles. */
/* eslint-disable no-console -- examples print their results */
import { createNorthCX, NorthCXAPIError, NorthCXConnectionError } from '@northcx/sdk';

import { northcx, options } from './client';

// 1. Default: methods resolve with `{ data, error }`.
const { error } = await northcx().agents.get({ path: { id: 'agt_does_not_exist' } });
if (error instanceof NorthCXAPIError) {
  console.log('returned:', error.status, error.code, `(request ${error.requestId})`);
}

// 2. throwOnError: methods reject, and `data` is always present on success.
const strict = createNorthCX({ ...options(), throwOnError: true });
try {
  await strict.agents.create({ body: { title: '' } });
} catch (thrown) {
  if (thrown instanceof NorthCXAPIError && thrown.code === 'validation_error') {
    console.log('thrown:', thrown.status, thrown.details);
  } else if (thrown instanceof NorthCXConnectionError) {
    console.log('network trouble:', thrown.message);
  } else {
    throw thrown;
  }
}
