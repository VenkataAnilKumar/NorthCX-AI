import { imageUrl } from '@lobechat/const';
import { AGENT_ARTWORK_STYLES, type AgentArtworkStyle } from '@lobechat/prompts';

/** Styles a person can pick. `lobe` is left out: it draws LobeHub's own mascot. */
export const ARTWORK_STYLE_OPTIONS: AgentArtworkStyle[] = AGENT_ARTWORK_STYLES.filter(
  (style) => style !== 'lobe',
);

export const DEFAULT_ARTWORK_STYLE_OPTION: AgentArtworkStyle = 'lineArt';

const lineArtReferenceImageUrl = (appOrigin: string) =>
  new URL(imageUrl('agent-artwork-styles/line-art-reference.webp'), appOrigin).toString();

export const styleReferencesForArtworkStyle = (
  style: AgentArtworkStyle,
  appOrigin?: string,
): string[] | undefined =>
  style === 'lineArt' && appOrigin ? [lineArtReferenceImageUrl(appOrigin)] : undefined;
