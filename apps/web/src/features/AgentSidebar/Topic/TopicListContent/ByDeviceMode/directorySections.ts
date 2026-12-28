import { type ChatTopic, type GroupedTopic } from '@/types/topic';
import { getTopicWorkingDirectorySourcePath } from '@/utils/client/topic';

export const NO_DIRECTORY_SECTION_ID = 'no-directory';
const DEVICE_GROUP_PREFIX = 'device:';
const NO_DEVICE_GROUP_ID = 'no-device';

/**
 * Whether a by-device group nests its topics by directory. An agent's topics
 * on one device spread over its directories, so the device leads and its
 * directories follow. Synthetic buckets (favorites) stay flat.
 */
export const sectionsDeviceGroupByDirectory = (groupId: string) =>
  groupId.startsWith(DEVICE_GROUP_PREFIX) || groupId === NO_DEVICE_GROUP_ID;
const PATH_SECTION_PREFIX = 'path:';

export interface DirectorySection extends GroupedTopic {
  /**
   * The device the section's newest topic ran on — a bare path only holds on
   * that machine.
   */
  deviceId?: string;
  /** The folder the section's newest topic works in. */
  path?: string;
}

const basename = (path: string) => path.split(/[/\\]+/).findLast(Boolean) ?? path;

/**
 * Section one device's topics by the folder they work in. Sections keep the
 * incoming (sidebar-sorted) order, so the directory with the most recent topic
 * leads; topics without any directory trail in their own section. Returns
 * `undefined` when no topic has a directory, so the caller lists them flat.
 */
export const groupTopicsByDirectory = (topics: ChatTopic[]): DirectorySection[] | undefined => {
  const sections = new Map<string, DirectorySection>();
  const loose: ChatTopic[] = [];

  for (const topic of topics) {
    const path = getTopicWorkingDirectorySourcePath(topic);
    if (!path) {
      loose.push(topic);
      continue;
    }
    const id = `${PATH_SECTION_PREFIX}${path}`;
    const deviceId = topic.metadata?.boundDeviceId ?? undefined;
    const existing = sections.get(id);
    if (existing) {
      existing.children.push(topic);
      existing.deviceId ??= deviceId;
    } else {
      sections.set(id, { children: [topic], deviceId, id, path });
    }
  }

  // Sections only tell directories apart: a device without any directory
  // lists its topics directly instead of nesting them under "No directory".
  if (sections.size === 0) return undefined;
  const result = [...sections.values()];
  if (loose.length) result.push({ children: loose, id: NO_DIRECTORY_SECTION_ID });
  return result;
};

/** A folder reads as its last path segment; topics without one share a section. */
export const directorySectionTitle = (section: DirectorySection, noDirectory: string): string =>
  section.path ? basename(section.path) : noDirectory;
