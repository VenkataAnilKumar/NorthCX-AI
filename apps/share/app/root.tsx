import '@/styles/stylex.css';

import { BRANDING_NAME } from '@northcx/business-const';
import type { PropsWithChildren } from 'react';
import type { MetaFunction } from 'react-router';
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
  useRouteLoaderData,
} from 'react-router';

import ErrorCapture, { type ErrorType } from '@/components/Error';
import { DEFAULT_LANG } from '@/const/locale';
import NextThemeProvider from '@/layout/GlobalProvider/NextThemeProvider';
import { isChunkLoadError, notifyChunkError } from '@/utils/chunkError';

import ShareAppShell from '../src/shell';
import { createShareT, loadShareResources } from '../src/shell/createShareI18n';
import { buildPageMeta, shareMetaDescription } from './lib/seo';

export const loader = async () => {
  const resources = await loadShareResources();

  return {
    description: shareMetaDescription(createShareT(resources), 'topicDescription'),
    resources,
  };
};

export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  buildPageMeta({
    description: loaderData?.description ?? shareMetaDescription(undefined, 'topicDescription'),
    title: BRANDING_NAME,
  });

const bodyBackground = `
html body { background: #f8f8f8; }
html[data-theme='dark'] body { background-color: #000; }
`;

export const Layout = ({ children }: PropsWithChildren) => {
  return (
    <html suppressHydrationWarning dir="ltr" lang={DEFAULT_LANG}>
      <head>
        <meta charSet="utf-8" />
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <link href="/favicon.ico" rel="icon" />
        <Meta />
        <Links />
        <style dangerouslySetInnerHTML={{ __html: bodyBackground }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
};

export default function Root() {
  const data = useRouteLoaderData<typeof loader>('root');

  return (
    <NextThemeProvider>
      <ShareAppShell resources={data?.resources} serverConfig={null}>
        <Outlet />
      </ShareAppShell>
    </NextThemeProvider>
  );
}

export const ErrorBoundary = () => {
  const rawError = useRouteError();
  const data = useRouteLoaderData<typeof loader>('root');

  if (typeof window !== 'undefined' && isChunkLoadError(rawError)) notifyChunkError();

  const error =
    rawError instanceof Error ? (rawError as ErrorType) : new Error(JSON.stringify(rawError));

  // The boundary replaces Root, so it must rebuild the provider shell itself
  // (theme + i18n) for the shared error page to render properly.
  return (
    <NextThemeProvider>
      <ShareAppShell resources={data?.resources} serverConfig={null}>
        <ErrorCapture error={error} />
      </ShareAppShell>
    </NextThemeProvider>
  );
};
