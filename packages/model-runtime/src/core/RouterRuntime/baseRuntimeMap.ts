import { NorthCXAnthropicAI } from '../../providers/anthropic';
import { NorthCXAzureAI } from '../../providers/azureai';
import { NorthCXAzureOpenAI } from '../../providers/azureOpenai';
import { NorthCXBedrockAI } from '../../providers/bedrock';
import { NorthCXCloudflareAI } from '../../providers/cloudflare';
import { NorthCXDeepSeekAI } from '../../providers/deepseek';
import { NorthCXDoubaoSpeechAI } from '../../providers/doubaospeech';
import { NorthCXElevenLabsAI } from '../../providers/elevenlabs';
import { NorthCXFalAI } from '../../providers/fal';
import { NorthCXFishAudioAI } from '../../providers/fishaudio';
import { NorthCXGoogleAI } from '../../providers/google';
import { NorthCXMetaAI } from '../../providers/meta';
import { NorthCXMinimaxAI } from '../../providers/minimax';
import { NorthCXMoonshotAI } from '../../providers/moonshot';
import { NorthCXOpenAI } from '../../providers/openai';
import { NorthCXQwenAI } from '../../providers/qwen';
import { NorthCXTypeSafeAI } from '../../providers/typesafe';
import { NorthCXVertexAI } from '../../providers/vertexai';
import { NorthCXVolcengineAI } from '../../providers/volcengine';
import { NorthCXXAI } from '../../providers/xai';
import { NorthCXXiaomiMiMoAI } from '../../providers/xiaomimimo';
import { NorthCXZhipuAI } from '../../providers/zhipu';
import type { ApiType, RuntimeClass } from './apiTypes';

export const baseRuntimeMap = {
  anthropic: NorthCXAnthropicAI,
  azure: NorthCXAzureAI,
  azureopenai: NorthCXAzureOpenAI,
  bedrock: NorthCXBedrockAI,
  cloudflare: NorthCXCloudflareAI,
  deepseek: NorthCXDeepSeekAI,
  doubaospeech: NorthCXDoubaoSpeechAI,
  elevenlabs: NorthCXElevenLabsAI,
  fal: NorthCXFalAI,
  fishaudio: NorthCXFishAudioAI,
  google: NorthCXGoogleAI,
  meta: NorthCXMetaAI,
  minimax: NorthCXMinimaxAI,
  moonshot: NorthCXMoonshotAI,
  openai: NorthCXOpenAI,
  qwen: NorthCXQwenAI,
  typesafe: NorthCXTypeSafeAI,
  vertexai: NorthCXVertexAI,
  volcengine: NorthCXVolcengineAI,
  xai: NorthCXXAI,
  xiaomimimo: NorthCXXiaomiMiMoAI,
  zhipu: NorthCXZhipuAI,
} satisfies Record<ApiType, RuntimeClass>;
