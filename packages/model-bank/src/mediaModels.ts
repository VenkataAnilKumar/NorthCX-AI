import type { AiModelType } from './types';

const VIDEO_MODEL_PATTERN =
  /cogvideo|gemini-omni|grok-imagine-video|hailuo|happyhorse|hunyuan-?video|hy-video|kling.*video|minimax[-/]h3|musesteamer.*-(?:i2v|t2v)|pixverse|seedance|\bsora\b|\bveo-|\bvidu|yt-video|(?:^|[-/])(?:i2v|it2v|kf2v|r2v|s2v|t2v)(?:-|$)|2video/i;

const MUSIC_MODEL_PATTERN = /ace-step|(?:^|[-/])music(?:[-/]|$)|\bsuno\b/i;

const IMAGE_MODEL_PATTERN =
  /animesharp|black-forest-labs\/|cogview|comfyui\/|dall-?e|dreamo$|^fal-ai\/|firefly|\bflux\b|glm-image|gpt-image|grok-imagine|hellomeme|hidream|hunyuan-?image|hunyuandit|hy-image|^image-01|-image-generation|:image$|imagen[-\d]|instantcharacter|irag|kolors|midjourney|musesteamer|omniconsistency|qwen-image|recraft|\bsdxl?\b|seedream|sensenova-u1|stable-?diffusion|step-\dx-|step-image|wan(?:x|xiang)|wan2\.\d-(?:i2i|image|t2i)|z-image/i;

/**
 * Tells from a model id whether the model only makes pictures, videos or music.
 *
 * NorthCX has no page that uses such models, so the catalogue does not list them. Providers still
 * return them from "Fetch models", usually without a type, and without this check they would be
 * offered as chat models. A chat model that can also answer with a picture
 * (`gemini-3.1-flash-image`) is not one of them.
 */
export const detectMediaModelType = (modelId: string): AiModelType | undefined => {
  if (VIDEO_MODEL_PATTERN.test(modelId)) return 'video';
  if (MUSIC_MODEL_PATTERN.test(modelId)) return 'text2music';
  if (IMAGE_MODEL_PATTERN.test(modelId)) return 'image';
};

const MEDIA_MODEL_TYPES: ReadonlySet<string> = new Set(['image', 'text2music', 'video']);

/** Whether a model of this type only makes pictures, videos or music. */
export const isMediaModelType = (type?: string | null): boolean =>
  !!type && MEDIA_MODEL_TYPES.has(type);
