import { type NavItem } from '@/hooks/useNavLayout';

/**
 * Items with a fixed place, whatever order the person gave the rest: Search and
 * the grouped rows in the header, Files above the footer.
 */
export const PINNED_KEYS = new Set([
  'search',
  'home',
  'inbox',
  'conversations',
  'customers',
  'tasks',
  'customer-agents',
  'knowledge',
  'simulations',
  'automations',
  'policies',
  'quality',
  'alerts',
  'analytics',
  'people',
  'connections',
  'costs',
  'audit-log',
  'resource',
]);

export interface HeaderGroup {
  items: NavItem[];
  title?: NavItem['group'];
}

export const resolveHeaderItems = (items: NavItem[]) => {
  const visible = items.filter((item) => !item.hidden && PINNED_KEYS.has(item.key));
  const search = visible.find((item) => item.key === 'search');
  const files = visible.find((item) => item.key === 'resource');

  const groups: HeaderGroup[] = [];
  for (const item of visible) {
    if (item === search || item === files) continue;
    const last = groups.at(-1);
    if (last && last.title === item.group) last.items.push(item);
    else groups.push({ items: [item], title: item.group });
  }

  return { files, groups, search };
};
