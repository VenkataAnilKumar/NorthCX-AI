import { getComposioAppByIdentifier, getNorthCXSkillProviderById } from '@northcx/const';

import { usePublishDynamicRouteMeta } from '@/features/RouteMeta/usePublishDynamicRouteMeta';
import type { DynamicRouteMetaProps } from '@/spa/router/routeMeta';

export default function AppDynamicMeta({ onResolve, params }: DynamicRouteMetaProps) {
  const id = params.appId ?? '';
  const title = getNorthCXSkillProviderById(id)?.label ?? getComposioAppByIdentifier(id)?.label;
  usePublishDynamicRouteMeta({ title }, onResolve);
  return null;
}
