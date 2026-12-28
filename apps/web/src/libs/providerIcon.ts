/* eslint-disable eslint-core/no-restricted-imports -- the lazy wrapper in @/components/NorthCXIcons is the only importer */
import {
  ProviderCombine as NorthCXProviderCombine,
  ProviderIcon as NorthCXProviderIcon,
} from '@lobehub/icons';

/* eslint-enable eslint-core/no-restricted-imports */
// Do not turn these back into `export { ... }` re-exports: with rolldown's
// strictExecutionOrder (rolldown 1.2.12) the icon modules' init wrappers are
// then never called in production chunks, both exports stay undefined and the
// lazy loaders in @/components/NorthCXIcons crash with React #306.
export const ProviderIcon = NorthCXProviderIcon;
export const ProviderCombine = NorthCXProviderCombine;
