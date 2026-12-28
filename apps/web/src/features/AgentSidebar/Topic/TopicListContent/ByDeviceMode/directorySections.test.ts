import { describe, expect, it } from 'vitest';

import { type ChatTopic } from '@/types/topic';

import {
  directorySectionTitle,
  groupTopicsByDirectory,
  NO_DIRECTORY_SECTION_ID,
  sectionsDeviceGroupByDirectory,
} from './directorySections';

const topic = (id: string, workingDirectory?: string, boundDeviceId?: string) =>
  ({ id, metadata: { boundDeviceId, workingDirectory }, title: id }) as ChatTopic;

describe('groupTopicsByDirectory', () => {
  it('sections topics by folder path, with the ones without a folder last', () => {
    const sections = groupTopicsByDirectory([
      topic('loose'),
      topic('a1', '/srv/app'),
      topic('p1', '/tmp/scratch'),
      topic('a2', '/srv/app'),
    ]);

    expect(sections?.map((section) => [section.id, section.children.map((t) => t.id)])).toEqual([
      ['path:/srv/app', ['a1', 'a2']],
      ['path:/tmp/scratch', ['p1']],
      [NO_DIRECTORY_SECTION_ID, ['loose']],
    ]);
  });

  /** @example a folder's "+" starts on the machine the folder was last used on. */
  it('carries the newest topic device on a folder section', () => {
    const sections = groupTopicsByDirectory([
      topic('p1', '/repo', 'device-b'),
      topic('p2', '/repo', 'device-c'),
    ]);

    expect(sections?.map((section) => [section.id, section.deviceId])).toEqual([
      ['path:/repo', 'device-b'],
    ]);
  });

  /** @example a device whose topics have no folder must not nest them under a lone "No directory". */
  it('returns undefined without any folder, so the device lists its topics flat', () => {
    expect(groupTopicsByDirectory([topic('a'), topic('b')])).toBeUndefined();
  });
});

describe('directorySectionTitle', () => {
  it('names a folder by its last segment and the rest by the given label', () => {
    const [folder, loose] = groupTopicsByDirectory([topic('p', '/tmp/scratch/'), topic('loose')])!;

    expect(directorySectionTitle(folder, 'No directory')).toBe('scratch');
    expect(directorySectionTitle(loose, 'No directory')).toBe('No directory');
  });
});

describe('sectionsDeviceGroupByDirectory', () => {
  /** @example by device: the device leads, its folders nest below it. */
  it.each(['device:device-1', 'no-device'])('nests %s by folder', (id) => {
    expect(sectionsDeviceGroupByDirectory(id)).toBe(true);
  });

  it('keeps synthetic buckets flat', () => {
    expect(sectionsDeviceGroupByDirectory('favorite')).toBe(false);
  });
});
