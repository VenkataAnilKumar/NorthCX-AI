import { describe, expect, it } from 'vitest';

import { PortalViewType } from '@/store/chat/slices/portal/initialState';

import { resolveTopicDrawerPortalHostViewType } from './useTopicDrawerArtifactPortal';

describe('resolveTopicDrawerPortalHostViewType', () => {
  it('keeps the task portal mounted while its drawer owns the artifact', () => {
    expect(
      resolveTopicDrawerPortalHostViewType({
        currentViewType: PortalViewType.Artifact,
        parentViewType: PortalViewType.TaskDetail,
        showArtifactPortal: true,
      }),
    ).toBe(PortalViewType.TaskDetail);
  });

  it('keeps the artifact in the outer host when no task portal owns it', () => {
    expect(
      resolveTopicDrawerPortalHostViewType({
        currentViewType: PortalViewType.Artifact,
        parentViewType: PortalViewType.TaskDetail,
        showArtifactPortal: false,
      }),
    ).toBe(PortalViewType.Artifact);
  });

  it('does not preserve an unrelated parent portal', () => {
    expect(
      resolveTopicDrawerPortalHostViewType({
        currentViewType: PortalViewType.Artifact,
        parentViewType: PortalViewType.Document,
        showArtifactPortal: true,
      }),
    ).toBe(PortalViewType.Artifact);
  });

  it('keeps the parent task portal mounted while its drawer owns a file preview', () => {
    expect(
      resolveTopicDrawerPortalHostViewType({
        currentViewType: PortalViewType.FilePreview,
        parentViewType: PortalViewType.TaskDetail,
        showArtifactPortal: true,
      }),
    ).toBe(PortalViewType.TaskDetail);
  });

  it('does not reroute views the drawer never hosts', () => {
    expect(
      resolveTopicDrawerPortalHostViewType({
        currentViewType: PortalViewType.Document,
        parentViewType: PortalViewType.TaskDetail,
        showArtifactPortal: true,
      }),
    ).toBe(PortalViewType.Document);
  });
});
