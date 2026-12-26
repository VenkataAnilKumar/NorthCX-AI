/** Decision model selecting the Agents that reply in a channel. */
export const DEFAULT_CHANNEL_ROUTING_MODEL = 'jev-1.14.0';
export const DEFAULT_CHANNEL_ROUTING_PROVIDER = 'typesafe';

export const DEFAULT_EMBEDDING_PROVIDER = 'openai';

/**
 * OpenAI already serves embeddings, voice and message routing here, so one key covers every default.
 * People change the models they use in Settings → Default models.
 */
export const DEFAULT_MODEL = 'gpt-5.6-luna';
export const DEFAULT_PROVIDER = 'openai';
export const DEFAULT_MINI_MODEL = 'gpt-5.6-luna';
export const DEFAULT_MINI_PROVIDER = 'openai';

/**
 * The speech-to-text model that transcribes voice messages for runtimes that only take text
 * (heterogeneous agents). It only takes effect once its provider is enabled, so a deployment
 * without that provider keeps voice input for those agents hidden.
 */
export const DEFAULT_ASR_MODEL = 'gpt-4o-mini-transcribe';
export const DEFAULT_ASR_PROVIDER = 'openai';
