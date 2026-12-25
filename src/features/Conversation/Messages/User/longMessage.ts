/** Past this many characters a user message renders as a short preview. */
export const LONG_MESSAGE_THRESHOLD = 30_000;

/** Whether a user message should render as the short plain preview instead of full markdown. */
export const shouldPreviewLongMessage = (text: string) => text.length > LONG_MESSAGE_THRESHOLD;
