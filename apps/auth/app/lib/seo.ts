import { APPLE_APP_STORE_ID, BRANDING_NAME } from '@lobechat/business-const';
import type { MetaDescriptor } from 'react-router';
import urlJoin from 'url-join';

import { OG_URL } from '@/const/url';
import { findAppSignInPage } from '@/utils/oidcAppSignIn';

import { readAuthResources } from '../shell/authResources';

/**
 * Set at build time by `vite.config.shared.mts`. Link previews and canonical links need this
 * deployment's own absolute address; without one the image stays relative and no canonical is sent.
 */
const APP_ORIGIN = process.env.APP_URL;
const OG_IMAGE_URL = APP_ORIGIN ? urlJoin(APP_ORIGIN, OG_URL) : OG_URL;
const INDEXABLE_PATHS = new Set(['/signin', '/signup']);

const interpolate = (text: string, appName = BRANDING_NAME) =>
  text.replaceAll('{{appName}}', appName);

const lookup = (
  resources: Record<string, string>,
  key: string,
  fallback: string,
  appName?: string,
) => interpolate(resources[key] || fallback, appName);

export const buildAuthMeta = (locale: string, pathname: string): MetaDescriptor[] => {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const auth = readAuthResources(locale).auth;
  const indexable = INDEXABLE_PATHS.has(normalized);
  const descriptionFallback = lookup(auth, 'signin.subtitle', '');

  let title = BRANDING_NAME;
  let description = descriptionFallback;
  let canonical: string | undefined;

  // An app's own pages carry its name and are reached only from the app: not indexed.
  const appPage = findAppSignInPage(normalized);
  if (appPage) {
    const { appName } = appPage.app;
    title =
      appPage.page === 'signIn'
        ? lookup(auth, 'appSignIn.start.title', 'Start using {{appName}}', appName)
        : lookup(auth, 'betterAuth.signup.cardTitle', 'Create a {{appName}} account', appName);
    description = title;
  }

  switch (normalized) {
    case '/signin': {
      title = lookup(auth, 'betterAuth.signin.emailStep.title', 'Sign In');
      description = lookup(auth, 'signin.subtitle', descriptionFallback);
      canonical = APP_ORIGIN && urlJoin(APP_ORIGIN, '/signin');
      break;
    }
    case '/signup': {
      title = lookup(auth, 'betterAuth.signup.title', 'Create Account');
      description = lookup(auth, 'betterAuth.signup.subtitle', descriptionFallback);
      canonical = APP_ORIGIN && urlJoin(APP_ORIGIN, '/signup');
      break;
    }
    default: {
      break;
    }
  }

  const ogLocale = locale.replace('-', '_');
  const meta: MetaDescriptor[] = [
    { title },
    { content: description, name: 'description' },
    { content: indexable ? 'index, follow' : 'noindex, nofollow', name: 'robots' },
    { content: title, property: 'og:title' },
    { content: description, property: 'og:description' },
    { content: 'website', property: 'og:type' },
    { content: BRANDING_NAME, property: 'og:site_name' },
    { content: ogLocale, property: 'og:locale' },
    { content: OG_IMAGE_URL, property: 'og:image' },
    { content: title, property: 'og:image:alt' },
    { content: 'summary_large_image', name: 'twitter:card' },
    { content: title, name: 'twitter:title' },
    { content: description, name: 'twitter:description' },
    { content: OG_IMAGE_URL, name: 'twitter:image' },
  ];

  if (canonical) {
    meta.push(
      { href: canonical, rel: 'canonical', tagName: 'link' },
      { content: canonical, property: 'og:url' },
    );
  }

  if (APPLE_APP_STORE_ID) {
    meta.push({ content: `app-id=${APPLE_APP_STORE_ID}`, name: 'apple-itunes-app' });
  }

  return meta;
};
