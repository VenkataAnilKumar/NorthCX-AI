import type { LoaderFunctionArgs } from 'react-router';
import { redirect } from 'react-router';

import ShareLoading from '../../src/shell/ShareLoading';
import { cloudflareContext } from '../lib/cloudflareContext';

export const loader = ({ context }: LoaderFunctionArgs) => {
  const appHome = context.get(cloudflareContext).env.SHARE_APP_HOME as string | undefined;

  if (!appHome) throw new Response('Not found', { status: 404 });

  return redirect(appHome);
};

export default function ExitShare() {
  return <ShareLoading />;
}
