import { router } from '@/libs/trpc/lambda';

import { credsRouter } from './creds';
import { oidcRouter } from './oidc';

export const marketRouter = router({
  creds: credsRouter,
  oidc: oidcRouter,
});
