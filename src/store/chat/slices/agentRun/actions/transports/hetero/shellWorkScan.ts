/** The server scan's input cap; a longer run keeps its most recent calls. */
const MAX_SCAN_MESSAGES = 500;

export interface ShellWorkScanDeps {
  refresh: (topicId: string) => Promise<void>;
  register: (params: {
    anchorMessageId: string;
    messageIds: string[];
    topicId: string;
  }) => Promise<{ registered: number }>;
  topicId?: string | null;
}

/**
 * Shell Work scan for a desktop-LOCAL hetero run. Such runs have no server
 * operation, so on clean completion the server replays its shell scan over the
 * tool messages the executor reports (`work.registerShellWorksForRun`).
 */
export const createShellWorkScan = ({ refresh, register, topicId }: ShellWorkScanDeps) => ({
  complete: async (finalAssistantId: string | undefined, toolMessageIds: string[]) => {
    // Topicless runs can't scan: the server checks the anchor against the topic.
    if (!topicId || !finalAssistantId || toolMessageIds.length === 0) return;
    try {
      const { registered } = await register({
        anchorMessageId: finalAssistantId,
        messageIds: toolMessageIds.slice(-MAX_SCAN_MESSAGES),
        topicId,
      });
      // Work summaries ride the message payload; re-pull it so the card renders.
      if (registered > 0) await refresh(topicId);
    } catch (err) {
      console.error('[HeterogeneousAgent] Failed to register shell works:', err);
    }
  },
});
