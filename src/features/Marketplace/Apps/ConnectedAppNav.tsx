import NavItem from '@/features/NavPanel/components/NavItem';
import WorkspaceLink from '@/features/Workspace/WorkspaceLink';

import { marketplaceAppPath } from '../paths';
import { AppIcon } from './AppIcon';
import { hasAppConnection } from './catalog';
import { useMarketplaceApps } from './useMarketplaceApps';

export default function ConnectedAppNav({ selected }: { selected?: string }) {
  const { apps } = useMarketplaceApps();
  return apps.filter(hasAppConnection).map((app) => (
    <WorkspaceLink key={app.id} to={marketplaceAppPath(app.id)}>
      <NavItem
        active={selected === app.id}
        icon={({ size }: { size: number }) => <AppIcon app={app} size={size} />}
        title={app.name}
      />
    </WorkspaceLink>
  ));
}
