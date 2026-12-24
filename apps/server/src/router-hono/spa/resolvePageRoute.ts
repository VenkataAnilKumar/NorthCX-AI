import { UAParser } from 'ua-parser-js';

import { authSpaRoutes } from '@/libs/next/nextjsOnlyRoutes';
import { isShareSpaRoute } from '@/libs/next/shareRoutes';
import { isAlwaysWorkbenchSpaRoute, isWorkbenchSpaRoute } from '@/libs/next/workbenchRoutes';

export type SpaApp = 'auth' | 'main' | 'share' | 'workbench';

export interface PageRoute {
  app: SpaApp;
  gatewayResolved: boolean;
  isMobile: boolean;
  pathname: string;
}

const GATEWAY_PREFIX = /^\/spa\/([^/]+)(\/.*)?$/;

const isUnder = (pathname: string, route: string) =>
  pathname === route || pathname.startsWith(`${route}/`);

const DESKTOP_ONLY_ROUTES = ['/share', '/acceptance', '/u'];

const isAuthSpaRoute = (pathname: string) =>
  authSpaRoutes.some((route) => isUnder(pathname, route));

const resolveApp = (pathname: string, isMobile: boolean): SpaApp => {
  if (isAuthSpaRoute(pathname)) return 'auth';
  if (isShareSpaRoute(pathname)) return 'share';
  if (isAlwaysWorkbenchSpaRoute(pathname) || (isMobile && isWorkbenchSpaRoute(pathname))) {
    return 'workbench';
  }
  return 'main';
};

export const resolvePageRoute = (url: URL, headers: Headers): PageRoute => {
  const prefixed = GATEWAY_PREFIX.exec(url.pathname);
  if (prefixed) {
    const isMobile = prefixed[1]!.endsWith('__1');
    const pathname = prefixed[2] || '/';

    return {
      app: resolveApp(pathname, isMobile),
      gatewayResolved: true,
      isMobile,
      pathname,
    };
  }

  const isMobile =
    !DESKTOP_ONLY_ROUTES.some((route) => isUnder(url.pathname, route)) &&
    new UAParser(headers.get('user-agent') || '').getDevice().type === 'mobile';

  return {
    app: resolveApp(url.pathname, isMobile),
    gatewayResolved: false,
    isMobile,
    pathname: url.pathname,
  };
};
