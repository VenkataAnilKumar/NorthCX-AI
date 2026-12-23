import { NorthCXAi21AI } from './providers/ai21';
import { NorthCX302AI } from './providers/ai302';
import { NorthCXAi360AI } from './providers/ai360';
import { NorthCXAiHubMixAI } from './providers/aihubmix';
import { NorthCXAkashChatAI } from './providers/akashchat';
import { NorthCXAntGroupAI } from './providers/antgroup';
import { NorthCXAnthropicAI } from './providers/anthropic';
import { NorthCXAzureAI } from './providers/azureai';
import { NorthCXAzureOpenAI } from './providers/azureOpenai';
import { NorthCXBaichuanAI } from './providers/baichuan';
import { NorthCXBailianCodingPlanAI } from './providers/bailianCodingPlan';
import { NorthCXBedrockAI } from './providers/bedrock';
import { NorthCXBflAI } from './providers/bfl';
import { NorthCXCerebrasAI } from './providers/cerebras';
import { NorthCXGPTAI } from './providers/chatGPT';
import { NorthCXCloudflareAI } from './providers/cloudflare';
import { NorthCXCohereAI } from './providers/cohere';
import { NorthCXCometAPIAI } from './providers/cometapi';
import { NorthCXComfyUI } from './providers/comfyui';
import { NorthCXDeepSeekAI } from './providers/deepseek';
import { NorthCXDoubaoSpeechAI } from './providers/doubaospeech';
import { NorthCXElevenLabsAI } from './providers/elevenlabs';
import { NorthCXFalAI } from './providers/fal';
import { NorthCXFireworksAI } from './providers/fireworksai';
import { NorthCXFishAudioAI } from './providers/fishaudio';
import { NorthCXGiteeAI } from './providers/giteeai';
import { NorthCXGithubAI } from './providers/github';
import { NorthCXGithubCopilotAI } from './providers/githubCopilot';
import { NorthCXGLMCodingPlanAI } from './providers/glmCodingPlan';
import { NorthCXGoogleAI } from './providers/google';
import { NorthCXGroq } from './providers/groq';
import { NorthCXHigressAI } from './providers/higress';
import { NorthCXHuggingFaceAI } from './providers/huggingface';
import { NorthCXHunyuanAI } from './providers/hunyuan';
import { NorthCXInfiniAI } from './providers/infiniai';
import { NorthCXInternLMAI } from './providers/internlm';
import { NorthCXJinaAI } from './providers/jina';
import { NorthCXKimiCodingPlanAI } from './providers/kimiCodingPlan';
import { NorthCXLMStudioAI } from './providers/lmstudio';
import { NorthCXLongCatAI } from './providers/longcat';
import { NorthCXMagpieAI } from './providers/magpie';
import { NorthCXMetaAI } from './providers/meta';
import { NorthCXMinimaxAI } from './providers/minimax';
import { NorthCXMinimaxCodingPlanAI } from './providers/minimaxCodingPlan';
import { NorthCXMistralAI } from './providers/mistral';
import { NorthCXModelScopeAI } from './providers/modelscope';
import { NorthCXMoonshotAI } from './providers/moonshot';
import { NorthCXNebiusAI } from './providers/nebius';
import { NorthCXNewAPIAI } from './providers/newapi';
import { NorthCXAI } from './providers/northcx';
import { NorthCXNovitaAI } from './providers/novita';
import { NorthCXNvidiaAI } from './providers/nvidia';
import { NorthCXOllamaAI } from './providers/ollama';
import { NorthCXOllamaCloudAI } from './providers/ollamacloud';
import { NorthCXOpenAI } from './providers/openai';
import { NorthCXOpenCodeCodingPlanAI } from './providers/opencodeCodingPlan';
import { NorthCXOpenCodeZenAI } from './providers/opencodeZen';
import { NorthCXOpenRouterAI } from './providers/openrouter';
import { NorthCXPerplexityAI } from './providers/perplexity';
import { NorthCXPPIOAI } from './providers/ppio';
import { NorthCXQiniuAI } from './providers/qiniu';
import { NorthCXQwenAI } from './providers/qwen';
import { NorthCXReplicateAI } from './providers/replicate';
import { NorthCXSambaNovaAI } from './providers/sambanova';
import { NorthCXSearch1API } from './providers/search1api';
import { NorthCXSenseNovaAI } from './providers/sensenova';
import { NorthCXSiliconCloudAI } from './providers/siliconcloud';
import { NorthCXSparkAI } from './providers/spark';
import { NorthCXStepfunAI } from './providers/stepfun';
import { NorthCXStraicoAI } from './providers/straico';
import { NorthCXStreamLakeAI } from './providers/streamlake';
import { NorthCXSuperGrokAI } from './providers/superGrok';
import { NorthCXTaichuAI } from './providers/taichu';
import { NorthCXTencentCloudAI } from './providers/tencentcloud';
import { NorthCXTogetherAI } from './providers/togetherai';
import { NorthCXTypeSafeAI } from './providers/typesafe';
import { NorthCXUnslothAI } from './providers/unsloth';
import { NorthCXUpstageAI } from './providers/upstage';
import { NorthCXV0AI } from './providers/v0';
import { NorthCXVercelAIGatewayAI } from './providers/vercelaigateway';
import { NorthCXVLLMAI } from './providers/vllm';
import { NorthCXVolcengineAI } from './providers/volcengine';
import { NorthCXVolcengineCodingPlanAI } from './providers/volcengineCodingPlan';
import { NorthCXWenxinAI } from './providers/wenxin';
import { NorthCXXAI } from './providers/xai';
import { NorthCXXiaomiMiMoAI } from './providers/xiaomimimo';
import { NorthCXXinferenceAI } from './providers/xinference';
import { NorthCXZenMuxAI } from './providers/zenmux';
import { NorthCXZeroOneAI } from './providers/zeroone';
import { NorthCXZhipuAI } from './providers/zhipu';

export const providerRuntimeMap = {
  ai21: NorthCXAi21AI,
  ai302: NorthCX302AI,
  ai360: NorthCXAi360AI,
  aihubmix: NorthCXAiHubMixAI,
  akashchat: NorthCXAkashChatAI,
  antgroup: NorthCXAntGroupAI,
  anthropic: NorthCXAnthropicAI,
  bailiancodingplan: NorthCXBailianCodingPlanAI,
  azure: NorthCXAzureOpenAI,
  azureai: NorthCXAzureAI,
  baichuan: NorthCXBaichuanAI,
  bedrock: NorthCXBedrockAI,
  bfl: NorthCXBflAI,
  cerebras: NorthCXCerebrasAI,
  chatgpt: NorthCXGPTAI,
  cloudflare: NorthCXCloudflareAI,
  cohere: NorthCXCohereAI,
  cometapi: NorthCXCometAPIAI,
  comfyui: NorthCXComfyUI,
  deepseek: NorthCXDeepSeekAI,
  doubaospeech: NorthCXDoubaoSpeechAI,
  elevenlabs: NorthCXElevenLabsAI,
  fal: NorthCXFalAI,
  fireworksai: NorthCXFireworksAI,
  fishaudio: NorthCXFishAudioAI,
  giteeai: NorthCXGiteeAI,
  github: NorthCXGithubAI,
  githubcopilot: NorthCXGithubCopilotAI,
  google: NorthCXGoogleAI,
  glmcodingplan: NorthCXGLMCodingPlanAI,
  groq: NorthCXGroq,
  higress: NorthCXHigressAI,
  huggingface: NorthCXHuggingFaceAI,
  hunyuan: NorthCXHunyuanAI,
  infiniai: NorthCXInfiniAI,
  internlm: NorthCXInternLMAI,
  jina: NorthCXJinaAI,
  kimicodingplan: NorthCXKimiCodingPlanAI,
  lmstudio: NorthCXLMStudioAI,
  northcx: NorthCXAI,
  longcat: NorthCXLongCatAI,
  magpie: NorthCXMagpieAI,
  meta: NorthCXMetaAI,
  minimax: NorthCXMinimaxAI,
  minimaxcodingplan: NorthCXMinimaxCodingPlanAI,
  mistral: NorthCXMistralAI,
  modelscope: NorthCXModelScopeAI,
  moonshot: NorthCXMoonshotAI,
  nebius: NorthCXNebiusAI,
  newapi: NorthCXNewAPIAI,
  novita: NorthCXNovitaAI,
  nvidia: NorthCXNvidiaAI,
  ollama: NorthCXOllamaAI,
  ollamacloud: NorthCXOllamaCloudAI,
  opencodecodingplan: NorthCXOpenCodeCodingPlanAI,
  opencodezen: NorthCXOpenCodeZenAI,
  openai: NorthCXOpenAI,
  openrouter: NorthCXOpenRouterAI,
  perplexity: NorthCXPerplexityAI,
  ppio: NorthCXPPIOAI,
  qiniu: NorthCXQiniuAI,
  qwen: NorthCXQwenAI,
  replicate: NorthCXReplicateAI,
  router: NorthCXNewAPIAI,
  sambanova: NorthCXSambaNovaAI,
  search1api: NorthCXSearch1API,
  sensenova: NorthCXSenseNovaAI,
  siliconcloud: NorthCXSiliconCloudAI,
  spark: NorthCXSparkAI,
  stepfun: NorthCXStepfunAI,
  straico: NorthCXStraicoAI,
  streamlake: NorthCXStreamLakeAI,
  supergrok: NorthCXSuperGrokAI,
  taichu: NorthCXTaichuAI,
  tencentcloud: NorthCXTencentCloudAI,
  togetherai: NorthCXTogetherAI,
  typesafe: NorthCXTypeSafeAI,
  unsloth: NorthCXUnslothAI,
  upstage: NorthCXUpstageAI,
  v0: NorthCXV0AI,
  vercelaigateway: NorthCXVercelAIGatewayAI,
  vllm: NorthCXVLLMAI,
  volcengine: NorthCXVolcengineAI,
  volcenginecodingplan: NorthCXVolcengineCodingPlanAI,
  wenxin: NorthCXWenxinAI,
  xai: NorthCXXAI,
  xiaomimimo: NorthCXXiaomiMiMoAI,
  xinference: NorthCXXinferenceAI,
  zenmux: NorthCXZenMuxAI,
  zeroone: NorthCXZeroOneAI,
  zhipu: NorthCXZhipuAI,
};
