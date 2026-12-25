import type { AIBaseModelCard } from 'model-bank';
import type OpenAI from 'openai';

import type {
  ASROptions,
  ASRPayload,
  ASRResponse,
  ChatMethodOptions,
  ChatStreamPayload,
  CheckCredentialsResult,
  DecisionOptions,
  DecisionPayload,
  DecisionQuestions,
  DecisionResponse,
  Embeddings,
  EmbeddingsOptions,
  EmbeddingsPayload,
  GenerateObjectOptions,
  GenerateObjectPayload,
  ModelRequestOptions,
  PullModelParams,
  TextToSpeechOptions,
  TextToSpeechPayload,
  TextToSpeechResponse,
} from '../types';

export interface NorthCXRuntimeAI {
  baseURL?: string;
  chat?: (payload: ChatStreamPayload, options?: ChatMethodOptions) => Promise<Response>;

  /**
   * Verify the configured key without generating anything (e.g. a balance endpoint).
   * Used by the provider settings checker for providers that serve no chat model
   * (`settings.checkMode: 'credentials'`). Throws an `AgentRuntimeError` on a rejected key.
   */
  checkCredentials?: () => Promise<CheckCredentialsResult>;

  /**
   * Answer typed questions with probabilities through a decision model.
   * Only implemented by providers that serve decision models.
   */
  decide?: <Q extends DecisionQuestions>(
    payload: DecisionPayload<Q>,
    options?: DecisionOptions,
  ) => Promise<DecisionResponse<Q>>;

  embeddings?: (payload: EmbeddingsPayload, options?: EmbeddingsOptions) => Promise<Embeddings[]>;

  generateObject?: (
    payload: GenerateObjectPayload,
    options?: GenerateObjectOptions,
  ) => Promise<any>;

  models?: () => Promise<any>;

  // Model management related interface
  pullModel?: (params: PullModelParams, options?: ModelRequestOptions) => Promise<Response>;

  textToSpeech?: (
    payload: TextToSpeechPayload,
    options?: TextToSpeechOptions,
  ) => Promise<TextToSpeechResponse>;

  transcribe?: (payload: ASRPayload, options?: ASROptions) => Promise<ASRResponse>;
}
/* eslint-enabled */

export abstract class NorthCXOpenAICompatibleRuntime {
  abstract baseURL: string;
  abstract client: OpenAI;

  abstract chat(payload: ChatStreamPayload, options?: ChatMethodOptions): Promise<Response>;
  abstract generateObject(
    payload: GenerateObjectPayload,
    options?: GenerateObjectOptions,
  ): Promise<Record<string, any>>;

  abstract models(): Promise<AIBaseModelCard[]>;

  abstract embeddings(
    payload: EmbeddingsPayload,
    options?: EmbeddingsOptions,
  ): Promise<Embeddings[]>;

  transcribe?(payload: ASRPayload, options?: ASROptions): Promise<ASRResponse>;

  textToSpeech?(
    payload: TextToSpeechPayload,
    options?: TextToSpeechOptions,
  ): Promise<TextToSpeechResponse>;
}
