export type TTSServer = 'openai';

export interface NorthCXAgentTTSConfig {
  showAllLocaleVoice?: boolean;
  ttsService: TTSServer;
  voice: {
    openai: string;
  };
}
