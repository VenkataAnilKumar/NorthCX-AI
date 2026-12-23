export { default as ArtworkStudioContent, type ArtworkStudioContentProps } from './Content';
export {
  ARTWORK_STYLE_OPTIONS,
  DEFAULT_ARTWORK_STYLE_OPTION,
  styleReferencesForArtworkStyle,
} from './styleReferences';
// Re-exported so a surface can render the studio without taking a direct
// dependency on `@lobechat/prompts`.
export type { AgentArtworkStyle } from '@lobechat/prompts';
