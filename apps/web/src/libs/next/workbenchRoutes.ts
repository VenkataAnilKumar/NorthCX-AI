const AGENT_DOCUMENT_ROUTE = /^\/agent\/[^/]+\/docs\/[^/]+\/?$/;

/** The paths the Workbench serves: an agent's document, on a phone. */
export const isWorkbenchSpaRoute = (pathname: string): boolean =>
  AGENT_DOCUMENT_ROUTE.test(pathname.split(/[?#]/, 1)[0]!);
