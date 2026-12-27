/** Re-reads the channel list after a write that may have opened a channel. The default does nothing. */
export const refreshChannelListIfEnabled = (): void => {};

/** Drops the signed-in user's channel data. The default does nothing. */
export const resetChannelUserData = (): void => {};
