/** Node types of removed features. The editor throws on a state that holds one. */
const REMOVED_NODE_TYPES = new Set(['refer-artboard']);

const hasRemovedNode = (nodes: unknown): boolean =>
  Array.isArray(nodes) &&
  nodes.some((node) => REMOVED_NODE_TYPES.has(node?.type) || hasRemovedNode(node?.children));

/** The state when the editor can load it, else nothing, so callers use the message's text. */
export const loadableEditorData = <T>(editorData: T): T | undefined =>
  hasRemovedNode((editorData as { root?: { children?: unknown } } | undefined)?.root?.children)
    ? undefined
    : editorData;

/**
 * Whether a persisted Lexical editor state has anything to render. Sending only
 * attachments still saves the composer's empty paragraph, which would render as
 * a blank line above the images. A state that holds a removed node is not
 * renderable either: the message's own text is shown instead.
 */
export const hasRenderableEditorData = (editorData: unknown): boolean => {
  if (!editorData || typeof editorData !== 'object') return false;

  const blocks = (editorData as { root?: { children?: unknown } }).root?.children;
  if (!Array.isArray(blocks) || hasRemovedNode(blocks)) return false;

  return blocks.some(
    (block) =>
      block?.type !== 'paragraph' || (Array.isArray(block.children) && block.children.length > 0),
  );
};
