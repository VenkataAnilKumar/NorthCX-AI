import { imageUrl } from '@northcx/const';
import { AGENT_ARTWORK_STYLES, type AgentArtworkStyle } from '@northcx/prompts';

/** Styles a person can pick. `northcx` is left out: it draws NorthCX's own mascot. */
export const ARTWORK_STYLE_OPTIONS: AgentArtworkStyle[] = AGENT_ARTWORK_STYLES.filter(
  (style) => style !== 'northcx',
);

export const DEFAULT_ARTWORK_STYLE_OPTION: AgentArtworkStyle = 'lineArt';

const lineArtReferenceImageUrl = (appOrigin: string) =>
  new URL(imageUrl('agent-artwork-styles/line-art-reference.webp'), appOrigin).toString();

export const styleReferencesForArtworkStyle = (
  style: AgentArtworkStyle,
  appOrigin?: string,
): string[] | undefined =>
  style === 'lineArt' && appOrigin ? [lineArtReferenceImageUrl(appOrigin)] : undefined;
