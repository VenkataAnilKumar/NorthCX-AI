/** Whitespace and quote marks differ freely between what was written and what a model copies. */
const comparable = (text: string) => text.replaceAll(/[\s"'“”‘’「」『』]/g, '').toLowerCase();

/**
 * The message a verbatim excerpt was copied from, newest first: when the same words recur, the
 * turn under review is the latest one. Undefined when the excerpt is empty or appears nowhere —
 * a hit then keeps only its topic rather than pointing at a message that did not say it.
 */
export const findQuotedMessage = (
  messages: { content: string | null; id: string }[],
  quote: string,
) => {
  const needle = comparable(quote);
  if (!needle) return;
  return messages.find((message) => comparable(message.content ?? '').includes(needle))?.id;
};
