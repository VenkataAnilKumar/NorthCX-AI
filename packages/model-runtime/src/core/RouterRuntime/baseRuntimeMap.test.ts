import { describe, expect, it } from 'vitest';

import { NorthCXDoubaoSpeechAI } from '../../providers/doubaospeech';
import { NorthCXElevenLabsAI } from '../../providers/elevenlabs';
import { NorthCXFishAudioAI } from '../../providers/fishaudio';
import { NorthCXTypeSafeAI } from '../../providers/typesafe';
import { baseRuntimeMap } from './baseRuntimeMap';

describe('baseRuntimeMap', () => {
  it('routes the typesafe api type through the TypeSafe runtime', () => {
    expect(baseRuntimeMap.typesafe).toBe(NorthCXTypeSafeAI);
  });

  it('routes the elevenlabs api type through the ElevenLabs speech runtime', () => {
    expect(baseRuntimeMap.elevenlabs).toBe(NorthCXElevenLabsAI);
  });

  it('routes the fishaudio api type through the Fish Audio speech runtime', () => {
    expect(baseRuntimeMap.fishaudio).toBe(NorthCXFishAudioAI);
  });

  it('routes the doubaospeech api type through the Doubao Speech runtime', () => {
    expect(baseRuntimeMap.doubaospeech).toBe(NorthCXDoubaoSpeechAI);
  });
});
