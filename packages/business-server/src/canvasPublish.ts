import type { NorthCXDatabase } from '@northcx/database';
import type { CanvasPublishBundle } from '@northcx/types';

export interface PublishCanvasSiteParams {
  bundle: CanvasPublishBundle;
  canvasId: string;
  db: NorthCXDatabase;
  deploymentId?: string;
  requestedSlug?: string;
  title: string;
  userId: string;
  workspaceId?: string;
}

export interface PublishCanvasSiteResult {
  deploymentId: string;
  subdomainLabel?: string | null;
  url: string;
}

export interface PublishArtboardSiteParams {
  artboardId: string;
  bundle: CanvasPublishBundle;
  db: NorthCXDatabase;
  deploymentId?: string;
  title: string;
  userId: string;
  workspaceId?: string;
}

export interface UnpublishCanvasSiteParams {
  db: NorthCXDatabase;
  deploymentId: string;
  userId: string;
  workspaceId?: string;
}

export const isCanvasPublishEnabled = () => false;

export const getCanvasPublishRuntimeUrl = async (_major: number): Promise<string | undefined> =>
  undefined;

export const publishCanvasSite = async (
  _params: PublishCanvasSiteParams,
): Promise<PublishCanvasSiteResult> => {
  throw new Error('Canvas publishing is not available in this deployment');
};

/**
 * Take a canvas's published site offline (a deleted canvas must not stay
 * public). Nothing is ever published here, so there is nothing to take down.
 */
export const unpublishCanvasSite = async (_params: UnpublishCanvasSiteParams): Promise<void> => {};

export const getArtboardViewerUrl = async (_major: number): Promise<string | undefined> =>
  undefined;

export const publishArtboardSite = async (
  _params: PublishArtboardSiteParams,
): Promise<PublishCanvasSiteResult> => {
  throw new Error('Artboard publishing is not available in this deployment');
};
