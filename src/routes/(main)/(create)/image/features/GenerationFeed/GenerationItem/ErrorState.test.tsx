import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import errorTexts from '@/locales/default/error';
import { AsyncTaskErrorType, AsyncTaskStatus } from '@/types/asyncTask';
import { type Generation, type GenerationBatch } from '@/types/generation';

import { ErrorState } from './ErrorState';

vi.mock('./styles', () => ({
  styles: {
    generationActionButton: 'generation-actions',
    placeholderContainer: 'placeholder-container',
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: (namespace: string | string[]) => ({
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    t: (key: string, options?: { group?: string; time?: string }) => {
      const namespaces = Array.isArray(namespace) ? namespace : [namespace];
      if (
        namespaces.includes('error') &&
        /^response\.ProviderImageContentModeration(?:Group)?Cooldown/.test(key)
      ) {
        const value = errorTexts[key as keyof typeof errorTexts];
        return (
          value
            ?.replace('{{group}}', options?.group ?? '')
            .replace('{{time}}', options?.time ?? '') ?? key
        );
      }
      if (
        namespaces.includes('error') &&
        key === 'response.ProviderImageContentModerationWarning'
      ) {
        return 'Translated image moderation warning';
      }

      if (namespaces.includes('error') && key === 'response.ProviderImageContentModeration') {
        return 'Translated image-page moderation';
      }

      return key;
    },
  }),
}));

describe('ErrorState', () => {
  afterEach(() => vi.useRealTimers());
  const generationBatch: GenerationBatch = {
    createdAt: new Date(),
    generations: [],
    id: 'batch-id',
    model: 'gpt-image-2',
    prompt: 'test prompt',
    provider: 'northcx',
  };

  it.each([
    [
      undefined,
      'Image generation is temporarily paused due to repeated safety rejections. Try again later with safer prompts.',
    ],
    [
      'invalid',
      'Image generation is temporarily paused due to repeated safety rejections. Try again later with safer prompts.',
    ],
    [
      '2026-09-07T10:00:00Z',
      'This generation was paused due to content safety restrictions. Its waiting period has ended. Revise your prompt and try again.',
    ],
  ])('handles historical retry time %s', (retryAt, expected) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-08T10:00:00Z'));
    const generation: Generation = {
      asyncTaskId: 'task-id',
      createdAt: new Date(),
      id: 'generation-id',
      task: {
        id: 'task-id',
        status: AsyncTaskStatus.Error,
        error: {
          name: AsyncTaskErrorType.ProviderContentModeration,
          body: { detail: 'response.ProviderImageContentModerationCooldown', retryAt },
        },
      },
    };
    render(
      <ErrorState
        aspectRatio="1 / 1"
        generation={generation}
        generationBatch={generationBatch}
        onCopyError={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText(expected!)).toBeTruthy();
    expect(screen.queryByText(/expected to resume at/)).toBeNull();
  });

  it('shows the retry time and updates when the recorded waiting period ends', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-08T10:00:00Z'));
    const retryAt = '2026-09-08T10:01:00Z';
    const generation: Generation = {
      asyncTaskId: 'task-id',
      createdAt: new Date(),
      id: 'generation-id',
      task: {
        id: 'task-id',
        status: AsyncTaskStatus.Error,
        error: {
          name: AsyncTaskErrorType.ProviderContentModeration,
          body: {
            detail:
              'Image generation is temporarily paused due to repeated safety rejections. Try again later with safer prompts.',
            retryAt,
          },
        },
      },
    };
    render(
      <ErrorState
        aspectRatio="1 / 1"
        generation={generation}
        generationBatch={generationBatch}
        onCopyError={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    const time = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(retryAt));
    expect(
      screen.getByText(
        `Image generation is temporarily paused due to repeated safety rejections and is expected to resume at ${time}. Revise your prompt before retrying.`,
      ),
    ).toBeTruthy();
    act(() => vi.advanceTimersByTime(60_000));
    expect(
      screen.getByText(
        'This generation was paused due to content safety restrictions. Its waiting period has ended. Revise your prompt and try again.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/expected to resume at/)).toBeNull();
  });

  it('names the paused model family so the user can switch to another image model', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-08T10:00:00Z'));
    const retryAt = '2026-09-08T12:00:00Z';
    const generation: Generation = {
      asyncTaskId: 'task-id',
      createdAt: new Date(),
      id: 'generation-id',
      task: {
        id: 'task-id',
        status: AsyncTaskStatus.Error,
        error: {
          name: AsyncTaskErrorType.ProviderContentModeration,
          body: {
            detail: 'response.ProviderImageContentModerationCooldown',
            pausedModelGroup: 'Gemini',
            retryAt,
          },
        },
      },
    };
    render(
      <ErrorState
        aspectRatio="1 / 1"
        generation={generation}
        generationBatch={generationBatch}
        onCopyError={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    const time = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(retryAt));
    expect(
      screen.getByText(
        `Gemini image models are paused due to repeated safety rejections and are expected to resume at ${time}. Revise your prompt, or switch to another image model for now.`,
      ),
    ).toBeTruthy();
  });

  it.each([
    'Image generation is temporarily paused due to repeated safety rejections. Try again later with safer prompts.',
    'response.ProviderImageContentModerationCooldown',
  ])('localizes image cooldown details: %s', (detail) => {
    const generation: Generation = {
      asyncTaskId: 'task-id',
      createdAt: new Date(),
      id: 'generation-id',
      task: {
        error: { body: { detail }, name: AsyncTaskErrorType.ProviderContentModeration },
        id: 'task-id',
        status: AsyncTaskStatus.Error,
      },
    };

    render(
      <ErrorState
        aspectRatio="1 / 1"
        generation={generation}
        generationBatch={generationBatch}
        onCopyError={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        'Image generation is temporarily paused due to repeated safety rejections. Try again later with safer prompts.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(detail)).toBeNull();
  });

  it('translates provider moderation response keys before rendering', () => {
    const generation: Generation = {
      asyncTaskId: 'task-id',
      createdAt: new Date(),
      id: 'generation-id',
      task: {
        error: {
          body: { detail: 'response.ProviderImageContentModerationWarning' },
          name: AsyncTaskErrorType.ProviderContentModeration,
        },
        id: 'task-id',
        status: AsyncTaskStatus.Error,
      },
    };

    render(
      <ErrorState
        aspectRatio="1 / 1"
        generation={generation}
        generationBatch={generationBatch}
        onCopyError={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText('Translated image moderation warning')).toBeTruthy();
    expect(screen.queryByText('response.ProviderImageContentModerationWarning')).toBeNull();
  });

  it.each([
    'Content policy check failed. Revise your prompt and try again.',
    'Content policy check failed. Please revise your prompt.',
  ])('shows image-page guidance for the generic moderation message: %s', (detail) => {
    const generation: Generation = {
      asyncTaskId: 'task-id',
      createdAt: new Date(),
      id: 'generation-id',
      task: {
        error: {
          body: { detail },
          name: AsyncTaskErrorType.ProviderContentModeration,
        },
        id: 'task-id',
        status: AsyncTaskStatus.Error,
      },
    };

    render(
      <ErrorState
        aspectRatio="1 / 1"
        generation={generation}
        generationBatch={generationBatch}
        onCopyError={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText('Translated image-page moderation')).toBeTruthy();
    expect(screen.queryByText(detail)).toBeNull();
  });
});
