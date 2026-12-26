import { useFetchWorkspaceMembers } from '@/business/client/hooks/useFetchWorkspaceMembers';
import type { ProjectDetail } from '@/store/project';
import { useProjectDirectories, useProjectDirectoryStore } from '@/store/projectWorkingDirectory';

import { toMemberSource, toOnboardingFacts } from './facts';
import { getOnboardingChecklist } from './steps';

export const useOnboardingChecklist = (detail: ProjectDetail) => {
  const { project } = detail;

  const directoriesRequest = useProjectDirectoryStore((s) => s.useFetchDirectories)(project.id);
  const directories = useProjectDirectories(project.id);
  const topicsRequest = useProjectDirectoryStore((s) => s.useFetchProjectTopics)(project.id);
  const topics = useProjectDirectoryStore((s) => s.projectTopicsMap[project.id]);
  const members = useFetchWorkspaceMembers();

  return getOnboardingChecklist(
    { inWorkspace: Boolean(project.workspaceId) },
    toOnboardingFacts({
      directories: {
        error: directoriesRequest.error,
        rows: directoriesRequest.hasData ? directories : undefined,
      },
      knowledgeBaseCount: detail.knowledgeBases?.length ?? 0,
      members: toMemberSource(members),
      tasks: detail.tasks ?? undefined,
      topics: { error: topicsRequest.error, rows: topicsRequest.hasData ? topics : undefined },
    }),
  );
};
