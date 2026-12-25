// @vitest-environment node
import OpenAI from 'openai';
import type { Mock } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as nonStreamToStreamModule from '../../core/protocols/openaiChatCompletions/nonStreamToStream';
import * as chatCompletionsStreamModule from '../../core/protocols/openaiChatCompletions/stream';
import * as responsesStreamModule from '../../core/protocols/openaiResponses/stream';
import { AgentRuntimeErrorType } from '../../types/error';
import * as debugStreamModule from '../../utils/debugStream';
import * as getModelPricingModule from '../../utils/getModelPricing';
import { NorthCXAzureOpenAI } from './index';

const bizErrorType = 'ProviderBizError';
const invalidErrorType = 'InvalidProviderAPIKey';

// Mock the console.error to avoid polluting test output
vi.spyOn(console, 'error').mockImplementation(() => {});

describe('NorthCXAzureOpenAI', () => {
  let instance: NorthCXAzureOpenAI;

  beforeEach(() => {
    instance = new NorthCXAzureOpenAI({
      baseURL: 'https://test.openai.azure.com/',
      apiKey: 'test_key',
    });

    // 使用 vi.spyOn 来模拟 streamChatCompletions 方法
    vi.spyOn(instance['client'].chat.completions, 'create').mockResolvedValue(
      new ReadableStream() as any,
    );
    vi.spyOn(instance['client'].responses, 'create').mockResolvedValue(new ReadableStream() as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should throw InvalidAzureAPIKey error when apikey or endpoint is missing', () => {
      try {
        new NorthCXAzureOpenAI();
      } catch (e) {
        expect(e).toEqual({ errorType: invalidErrorType });
      }
    });

    it('should create an instance of OpenAIClient with correct parameters', () => {
      const baseURL = 'https://test.openai.azure.com/';
      const apiKey = 'test_key';

      const instance = new NorthCXAzureOpenAI({ baseURL, apiKey });

      expect(instance.client).toBeInstanceOf(OpenAI);
      expect(instance.baseURL).toBe('https://test.openai.azure.com/openai/v1');
    });
  });

  describe('chat', () => {
    it('should return a Response on successful API call', async () => {
      // Arrange
      const mockStream = new ReadableStream();
      const mockResponse = Promise.resolve(mockStream);

      (instance['client'].chat.completions.create as Mock).mockResolvedValue(mockResponse);
      vi.spyOn(getModelPricingModule, 'getModelPricing').mockResolvedValue(undefined);

      // Act
      const result = await instance.chat({
        messages: [{ content: 'Hello', role: 'user' }],
        model: 'text-davinci-003',
        temperature: 0,
      });

      // Assert
      expect(result).toBeInstanceOf(Response);
    });

    describe('streaming response', () => {
      it('should use responses API and append web_search tool when enabledSearch is true', async () => {
        const mockStream = new ReadableStream() as any;
        const mockPricing = { units: [] };

        instance = new NorthCXAzureOpenAI({
          apiKey: 'test_key',
          baseURL: 'https://test.openai.azure.com/',
          id: 'northcx',
        });

        vi.spyOn(instance['client'].chat.completions, 'create').mockResolvedValue(
          new ReadableStream() as any,
        );
        vi.spyOn(instance['client'].responses, 'create').mockResolvedValue(mockStream);
        vi.spyOn(getModelPricingModule, 'getModelPricing').mockResolvedValue(mockPricing as any);
        vi.spyOn(responsesStreamModule, 'OpenAIResponsesStream').mockReturnValue(
          new ReadableStream(),
        );

        await instance.chat({
          enabledSearch: true,
          messages: [{ role: 'user', content: "Search for today's OpenAI news." }],
          model: 'gpt-5.4',
          reasoning_effort: 'medium',
          stream: true,
          top_p: 0.9,
          verbosity: 'high',
        } as any);

        expect(instance['client'].chat.completions.create).not.toHaveBeenCalled();

        const createCall = (instance['client'].responses.create as Mock).mock.calls[0][0];

        expect(createCall.input).toBeDefined();
        expect(createCall.model).toBe('gpt-5.4');
        expect(createCall.reasoning).toEqual({ effort: 'medium', summary: 'auto' });
        expect(createCall.store).toBe(false);
        expect(createCall.stream).toBe(true);
        expect(createCall.text).toEqual({ verbosity: 'high' });
        expect(createCall.top_p).toBeUndefined();
        expect(createCall.tools).toEqual(
          expect.arrayContaining([expect.objectContaining({ type: 'web_search' })]),
        );

        expect(responsesStreamModule.OpenAIResponsesStream).toHaveBeenCalledWith(
          mockStream,
          expect.objectContaining({
            inputStartAt: expect.any(Number),
            payload: expect.objectContaining({
              apiMode: 'responses',
              model: 'gpt-5.4',
              pricing: mockPricing,
              provider: 'northcx',
            }),
          }),
        );
      });

      it('should preserve GPT-5.6 Pro mode and Max effort in Responses payloads', async () => {
        const mockStream = new ReadableStream() as any;

        vi.spyOn(instance['client'].responses, 'create').mockResolvedValue(mockStream);
        vi.spyOn(getModelPricingModule, 'getModelPricing').mockResolvedValue(undefined);
        vi.spyOn(responsesStreamModule, 'OpenAIResponsesStream').mockReturnValue(
          new ReadableStream(),
        );

        await instance.chat({
          messages: [{ content: 'Review this migration.', role: 'user' }],
          model: 'gpt-5.6-sol',
          reasoning: { mode: 'pro' },
          reasoning_effort: 'max',
          stream: true,
        });

        const createCall = (instance['client'].responses.create as Mock).mock.calls[0][0];

        expect(createCall.reasoning).toEqual({
          effort: 'max',
          mode: 'pro',
          summary: 'auto',
        });
      });

      it('should prune the sampling params GPT-6 Astra rejects on the Responses API', async () => {
        const mockStream = new ReadableStream() as any;
        vi.spyOn(instance['client'].responses, 'create').mockResolvedValue(mockStream);
        vi.spyOn(getModelPricingModule, 'getModelPricing').mockResolvedValue(undefined);
        vi.spyOn(responsesStreamModule, 'OpenAIResponsesStream').mockReturnValue(
          new ReadableStream(),
        );

        await instance.chat({
          messages: [{ content: 'Review this migration.', role: 'system' }],
          model: 'gpt-6-astra',
          reasoning_effort: 'xhigh',
          stream: true,
          temperature: 0.7,
          top_p: 0.9,
        } as any);

        const createCall = (instance['client'].responses.create as Mock).mock.calls[0][0];

        expect(createCall.model).toBe('gpt-6-astra');
        expect(createCall.reasoning).toEqual({ effort: 'xhigh', summary: 'auto' });
        expect(createCall.input[0].role).toBe('developer');
        expect(createCall.temperature).toBeUndefined();
        expect(createCall.top_logprobs).toBeUndefined();
        expect(createCall.top_p).toBeUndefined();
      });

      it('should use deploymentName for Azure Responses API requests while keeping logical model for pricing', async () => {
        const mockStream = new ReadableStream() as any;
        const mockPricing = { units: [] };

        instance = new NorthCXAzureOpenAI({
          apiKey: 'test_key',
          baseURL: 'https://test.openai.azure.com/',
          id: 'northcx',
        });

        vi.spyOn(instance['client'].chat.completions, 'create').mockResolvedValue(
          new ReadableStream() as any,
        );
        vi.spyOn(instance['client'].responses, 'create').mockResolvedValue(mockStream);
        vi.spyOn(getModelPricingModule, 'getModelPricing').mockResolvedValue(mockPricing as any);
        vi.spyOn(responsesStreamModule, 'OpenAIResponsesStream').mockReturnValue(
          new ReadableStream(),
        );

        await instance.chat({
          deploymentName: 'prod-gpt-54',
          messages: [{ role: 'user', content: 'Hello' }],
          model: 'gpt-5.4',
          stream: true,
        } as any);

        expect(instance['client'].chat.completions.create).not.toHaveBeenCalled();

        const createCall = (instance['client'].responses.create as Mock).mock.calls[0][0];

        expect(createCall.model).toBe('prod-gpt-54');
        expect(createCall.reasoning).toEqual({ summary: 'auto' });
        expect(createCall.deploymentName).toBeUndefined();

        expect(responsesStreamModule.OpenAIResponsesStream).toHaveBeenCalledWith(
          mockStream,
          expect.objectContaining({
            payload: expect.objectContaining({
              apiMode: 'responses',
              model: 'gpt-5.4',
              pricing: mockPricing,
              provider: 'northcx',
            }),
          }),
        );
      });

      it('should strip unsupported params for Azure reasoning models and include usage in stream options', async () => {
        const mockStream = new ReadableStream() as any;
        const mockPricing = { units: [] };

        instance = new NorthCXAzureOpenAI({
          apiKey: 'test_key',
          baseURL: 'https://test.openai.azure.com/',
          id: 'northcx',
        });

        vi.spyOn(instance['client'].chat.completions, 'create').mockResolvedValue(mockStream);
        vi.spyOn(getModelPricingModule, 'getModelPricing').mockResolvedValue(mockPricing as any);
        vi.spyOn(chatCompletionsStreamModule, 'OpenAIStream').mockReturnValue(new ReadableStream());

        await instance.chat({
          frequency_penalty: 0.4,
          logit_bias: { '42': 1 },
          logprobs: true,
          max_tokens: 256,
          messages: [{ role: 'system', content: 'You are helpful.' }],
          model: 'o3',
          presence_penalty: 0.3,
          reasoning_effort: 'minimal',
          temperature: 0.7,
          top_logprobs: 2,
          top_p: 0.9,
        } as any);

        const createCall = (instance['client'].chat.completions.create as Mock).mock.calls[0][0];

        expect(createCall.frequency_penalty).toBeUndefined();
        expect(createCall.logit_bias).toBeUndefined();
        expect(createCall.logprobs).toBeUndefined();
        expect(createCall.max_tokens).toBeUndefined();
        expect(createCall.messages[0].role).toBe('developer');
        expect(createCall.presence_penalty).toBeUndefined();
        expect(createCall.reasoning_effort).toBe('low');
        expect(createCall.stream).toBe(true);
        expect(createCall.stream_options).toEqual({ include_usage: true });
        expect(createCall.temperature).toBeUndefined();
        expect(createCall.top_logprobs).toBeUndefined();
        expect(createCall.top_p).toBeUndefined();

        expect(getModelPricingModule.getModelPricing).toHaveBeenCalledWith(
          'o3',
          'northcx',
          undefined,
        );
        expect(chatCompletionsStreamModule.OpenAIStream).toHaveBeenCalledWith(
          mockStream,
          expect.objectContaining({
            inputStartAt: expect.any(Number),
            payload: expect.objectContaining({
              apiMode: 'chat_completions',
              includeUsageRequested: true,
              model: 'o3',
              pricing: mockPricing,
              provider: 'northcx',
            }),
          }),
        );
      });

      it('should handle multiple data chunks correctly', async () => {
        const mockStream = new ReadableStream() as any;
        vi.spyOn(instance['client'].chat.completions, 'create').mockResolvedValue(mockStream);
        vi.spyOn(chatCompletionsStreamModule, 'OpenAIStream').mockReturnValue(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('event: text\ndata: "你好！"\n\n'));
              controller.close();
            },
          }),
        );

        const result = await instance.chat({
          stream: true,
          max_tokens: 2048,
          temperature: 0.6,
          top_p: 1,
          model: 'gpt-35-turbo-16k',
          presence_penalty: 0,
          frequency_penalty: 0,
          messages: [{ role: 'user', content: '你好' }],
        });

        expect(result).toBeInstanceOf(Response);
        expect(chatCompletionsStreamModule.OpenAIStream).toHaveBeenCalledWith(
          mockStream,
          expect.objectContaining({
            inputStartAt: expect.any(Number),
            payload: expect.objectContaining({
              model: 'gpt-35-turbo-16k',
              provider: 'azure',
            }),
          }),
        );
      });

      it('should handle non-streaming response', async () => {
        vi.spyOn(nonStreamToStreamModule, 'transformResponseToStream').mockImplementation(() => {
          return new ReadableStream();
        });
        vi.spyOn(instance['client'].chat.completions, 'create').mockResolvedValue({
          choices: [],
          created: 1715516381,
          id: 'chatcmpl-non-stream',
          model: 'gpt-35-turbo-16k',
          object: 'chat.completion',
        } as any);
        // Act
        await instance.chat({
          stream: false,
          temperature: 0.6,
          model: 'gpt-35-turbo-16k',
          messages: [{ role: 'user', content: '你好' }],
        });

        // Assert
        expect(nonStreamToStreamModule.transformResponseToStream).toHaveBeenCalled();
      });
    });

    it('should handle o1 series models without streaming', async () => {
      vi.spyOn(nonStreamToStreamModule, 'transformResponseToStream').mockImplementation(() => {
        return new ReadableStream();
      });
      vi.spyOn(instance['client'].chat.completions, 'create').mockResolvedValue({
        choices: [],
        created: 1715516381,
        id: 'chatcmpl-o1',
        model: 'o1-preview',
        object: 'chat.completion',
      } as any);

      // Act
      await instance.chat({
        temperature: 0.6,
        model: 'o1-preview',
        messages: [{ role: 'user', content: '你好' }],
        stream: true,
      });

      // Assert
      expect(instance['client'].chat.completions.create).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'o1-preview', stream: false }),
        expect.anything(),
      );
      expect(nonStreamToStreamModule.transformResponseToStream).toHaveBeenCalled();
    });

    describe('Error', () => {
      it('should classify a Responses API remote media download timeout as retryable', async () => {
        const message =
          'Unable to download content from the provided URL before the timeout. Check that the URL is publicly accessible and responds promptly, or upload the file and provide a file_id instead.';
        const apiError = new OpenAI.APIError(
          400,
          {
            code: 'invalid_value',
            error: {
              code: 'invalid_value',
              message,
              param: 'url',
              type: 'invalid_request_error',
            },
            param: 'url',
            status: 400,
            type: 'invalid_request_error',
          },
          message,
          new Headers(),
        );

        (instance['client'].responses.create as Mock).mockRejectedValue(apiError);

        await expect(
          instance.chat({
            messages: [{ content: 'Describe this image', role: 'user' }],
            model: 'gpt-5.4-mini',
            temperature: 0,
          }),
        ).rejects.toMatchObject({
          errorType: AgentRuntimeErrorType.RemoteMediaDownloadTimeout,
          provider: 'azure',
        });
      });

      it('should classify a Responses API image count limit error for route fallback', async () => {
        const message = 'Exceeded maximum number of images (50) allowed in the request.';
        const apiError = new OpenAI.APIError(
          400,
          { code: null, message, param: 'input', type: 'invalid_request_error' },
          message,
          new Headers(),
        );

        (instance['client'].responses.create as Mock).mockRejectedValue(apiError);

        await expect(
          instance.chat({
            messages: [{ content: 'Describe these images', role: 'user' }],
            model: 'gpt-5.4-mini',
            temperature: 0,
          }),
        ).rejects.toMatchObject({
          errorType: AgentRuntimeErrorType.ExceededImageLimit,
          provider: 'azure',
        });
      });

      it('should return AzureBizError with DeploymentNotFound error', async () => {
        // Arrange
        const error = {
          code: 'DeploymentNotFound',
          message: 'Deployment not found',
        };

        (instance['client'].chat.completions.create as Mock).mockRejectedValue(error);

        // Act
        try {
          await instance.chat({
            messages: [{ content: 'Hello', role: 'user' }],
            model: 'text-davinci-003',
            temperature: 0,
          });
        } catch (e) {
          // Assert
          expect(e).toEqual({
            endpoint: 'https://***.openai.azure.com/openai/v1',
            error: {
              code: 'DeploymentNotFound',
              message: 'Deployment not found',
              deployId: 'text-davinci-003',
            },
            errorType: bizErrorType,
            provider: 'azure',
          });
        }
      });

      it('should return AgentRuntimeError for non-Azure errors', async () => {
        // Arrange
        const genericError = new Error('Generic Error');

        (instance['client'].chat.completions.create as Mock).mockRejectedValue(genericError);

        // Act
        try {
          await instance.chat({
            messages: [{ content: 'Hello', role: 'user' }],
            model: 'text-davinci-003',
            temperature: 0,
          });
        } catch (e) {
          // Assert
          expect(e).toEqual({
            endpoint: 'https://***.openai.azure.com/openai/v1',
            errorType: 'AgentRuntimeError',
            provider: 'azure',
            error: {
              name: genericError.name,
              cause: genericError.cause,
              message: genericError.message,
            },
          });
        }
      });
    });

    describe('DEBUG', () => {
      it('should call debugStream when DEBUG_CHAT_COMPLETION is 1', async () => {
        // Arrange
        const mockProdStream = new ReadableStream() as any;
        const mockDebugStream = new ReadableStream() as any;

        (instance['client'].chat.completions.create as Mock).mockResolvedValue({
          tee: () => [mockProdStream, mockDebugStream],
        });

        process.env.DEBUG_AZURE_CHAT_COMPLETION = '1';
        vi.spyOn(debugStreamModule, 'debugStream').mockImplementation(() => Promise.resolve());
        vi.spyOn(chatCompletionsStreamModule, 'OpenAIStream').mockReturnValue(new ReadableStream());

        // Act
        await instance.chat({
          messages: [{ content: 'Hello', role: 'user' }],
          model: 'text-davinci-003',
          temperature: 0,
        });

        // Assert
        expect(debugStreamModule.debugStream).toHaveBeenCalled();

        // Restore
        delete process.env.DEBUG_AZURE_CHAT_COMPLETION;
      });
    });
  });

  describe('transcribe', () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'speech.m4a', { type: 'audio/mp4' });

    /** The SDK probes FormData support with a `data:` fetch before the real POST. */
    const getTranscriptionRequest = (fetch: Mock): [string, RequestInit] => {
      const calls = fetch.mock.calls.filter(([, init]) => init?.method === 'POST');
      expect(calls).toHaveLength(1);
      return calls[0] as [string, RequestInit];
    };

    beforeEach(() => {
      vi.spyOn(getModelPricingModule, 'getModelPricing').mockResolvedValue(undefined);
    });

    const createTranscribeInstance = (
      fetch: Mock,
      options: { baseURL?: string; modelIdMapping?: Record<string, string> } & Record<
        string,
        unknown
      > = {},
    ) =>
      new NorthCXAzureOpenAI({
        apiKey: 'test_key',
        fetch,
        maxRetries: 0,
        ...options,
        baseURL: options.baseURL ?? 'https://test.cognitiveservices.azure.com/',
      });

    it('should call the deployments transcription path with api-version and api-key', async () => {
      const fetch = vi.fn().mockResolvedValue(
        Response.json({
          text: '你好世界',
          usage: { input_tokens: 151, output_tokens: 12, total_tokens: 163, type: 'tokens' },
        }),
      );
      const onUsage = vi.fn();
      const runtime = createTranscribeInstance(fetch);

      const result = await runtime.transcribe({ file, model: 'gpt-4o-transcribe' }, { onUsage });

      expect(result).toEqual({ text: '你好世界' });
      const [url, init] = getTranscriptionRequest(fetch);
      const requestURL = new URL(url);
      expect(requestURL.origin + requestURL.pathname).toBe(
        'https://test.cognitiveservices.azure.com/openai/deployments/gpt-4o-transcribe/audio/transcriptions',
      );
      expect(requestURL.searchParams.get('api-version')).toBe('2025-03-01-preview');
      expect(new Headers(init.headers).get('api-key')).toBe('test_key');
      expect(onUsage).toHaveBeenCalledWith(
        expect.objectContaining({ inputAudioTokens: 151, totalInputTokens: 151 }),
      );
    });

    it('should use the mapped deployment name and keep a custom openai path prefix', async () => {
      const fetch = vi.fn().mockResolvedValue(Response.json({ text: 'ok' }));
      const runtime = createTranscribeInstance(fetch, {
        baseURL: 'https://test.openai.azure.com/openai/v1/',
        modelIdMapping: { 'gpt-4o-mini-transcribe': 'prod-mini-transcribe' },
      });

      await runtime.transcribe({ file, model: 'gpt-4o-mini-transcribe' });

      const requestURL = new URL(getTranscriptionRequest(fetch)[0]);
      expect(requestURL.pathname).toBe(
        '/openai/deployments/prod-mini-transcribe/audio/transcriptions',
      );
    });

    it('should forward client options such as dangerouslyAllowBrowser (client BYOK path)', async () => {
      // The OpenAI SDK refuses to construct a client in a browser without this flag.
      vi.stubGlobal('window', { document: {} });
      try {
        const fetch = vi.fn().mockResolvedValue(Response.json({ text: 'ok' }));
        const runtime = createTranscribeInstance(fetch, { dangerouslyAllowBrowser: true });

        await expect(runtime.transcribe({ file, model: 'gpt-4o-transcribe' })).resolves.toEqual({
          text: 'ok',
        });
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('should keep chat requests on the v1 surface', async () => {
      const fetch = vi.fn().mockResolvedValue(Response.json({ text: 'ok' }));
      const runtime = createTranscribeInstance(fetch);

      await runtime.transcribe({ file, model: 'gpt-4o-transcribe' });

      expect(runtime.baseURL).toBe('https://test.cognitiveservices.azure.com/openai/v1');
      expect(runtime.client.baseURL).toBe('https://test.cognitiveservices.azure.com/openai/v1');
    });

    it('should attach the deployment id and deployments endpoint to DeploymentNotFound errors', async () => {
      const fetch = vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { error: { code: 'DeploymentNotFound', message: 'Deployment not found' } },
            { status: 404 },
          ),
        );
      const runtime = createTranscribeInstance(fetch, {
        modelIdMapping: { 'gpt-4o-transcribe': 'prod-transcribe' },
      });

      await expect(runtime.transcribe({ file, model: 'gpt-4o-transcribe' })).rejects.toMatchObject({
        error: expect.objectContaining({
          code: 'DeploymentNotFound',
          deployId: 'prod-transcribe',
        }),
        // Transcription bypasses the `/openai/v1` baseURL, so the error must not report it.
        endpoint: 'https://***.cognitiveservices.azure.com/openai',
        provider: 'azure',
      });
    });
  });
});
