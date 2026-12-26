import type { ReactNode } from 'react';

/** One folder as a directory picker lists it. */
export interface DirectoryEntry {
  /** Under the name: why it cannot be opened, or what it is. */
  description?: ReactNode;
  disabled?: boolean;
  name: string;
  path: string;
}

/** One folder's listing, and the ways to move through it. */
export interface DirectoryListing {
  /** Where the listing is; absent until the first answer arrives. */
  directory?: { parentPath?: string | null; path: string; roots?: string[] };
  entries: DirectoryEntry[];
  error?: unknown;
  /** In place of the generic failure text, when the source knows why it failed. */
  errorLabel?: string;
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  isRefreshing: boolean;
  /** In place of the generic loading text, e.g. while a cloud device wakes. */
  loadingLabel?: string;
  loadMore: () => void;
  refresh: () => Promise<void>;
  retry: () => void;
}

/**
 * Where a directory picker reads folders from and writes new ones to.
 *
 * `useListing` is a hook: a source is made by a hook of its own, and the
 * browser calls this unconditionally on every render.
 */
export interface DirectorySource {
  /** Make a folder inside `parentPath`. */
  createFolder: (parentPath: string, name: string) => Promise<{ path: string }>;
  useListing: (path?: string) => DirectoryListing;
}
