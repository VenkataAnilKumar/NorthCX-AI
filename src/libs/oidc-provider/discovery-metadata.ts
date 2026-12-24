import urlJoin from 'url-join';

import { OIDC_DISCOVERY_PATH } from './routes';

export const oidcDiscoveryUrl = (origin: string) => urlJoin(origin, OIDC_DISCOVERY_PATH);
