/** Error of a run whose operation stopped renewing its lease: the worker is gone. */
export const LEASE_EXPIRED_ERROR = 'Task operation lease expired.';
/**
 * Prefix of the error the runtime writes when the gateway's inactivity watchdog
 * abandons a run whose worker went silent (a device that slept or restarted, a
 * CLI that died). The run is lost exactly the way an expired lease is.
 */
export const ABANDONED_OPERATION_ERROR_PREFIX = 'Operation abandoned:';
/**
 * `task_topics.status` of a run that ended because its device was unavailable:
 * the dispatch could not reach it, or the run was lost while the device was
 * offline.
 */
export const DEVICE_OFFLINE_RUN_STATUS = 'device_offline';
/**
 * `task_topics.status` of a run that ended on a provider or CLI usage limit
 * ("You've hit your session limit · resets 4:30am"), which resets on its own.
 */
export const QUOTA_LIMITED_RUN_STATUS = 'quota_limited';
/**
 * `task_topics.status` of a run lost to a transport or runtime fault a retry
 * plausibly fixes (a timeout, an output the server discarded, a write that did
 * not persist).
 */
export const TRANSIENT_FAILED_RUN_STATUS = 'transient_failed';
