import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentProfileArtwork } from './index';

const mounts = vi.hoisted(() => ({ count: 0 }));
const uploadWithProgress = vi.hoisted(() => vi.fn());

vi.mock('@/store/file', () => ({
  useFileStore: (select: (s: unknown) => unknown) => select({ uploadWithProgress }),
}));

vi.mock('@/components/EmojiPicker', () => {
  const MockEmojiPicker = ({ onUpload }: { onUpload: (file: File) => void }) => {
    useEffect(() => {
      mounts.count += 1;
    }, []);
    return (
      <button onClick={() => onUpload(new File(['x'], 'me.png', { type: 'image/png' }))}>
        pick a picture
      </button>
    );
  };
  return { default: MockEmojiPicker };
});

const props = {
  agentId: 'agent',
  canEdit: true,
  locale: 'en-US',
  onAvatarChange: vi.fn(),
  onBackgroundChange: vi.fn(),
};

describe('AgentProfileArtwork', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mounts.count = 0;
  });

  // A remount closes the popup, so picking a second shape or color would need reopening it.
  it('keeps the avatar picker mounted while a character is picked', () => {
    const { rerender } = render(<AgentProfileArtwork {...props} avatar="agent-avatar:cat:green" />);

    rerender(<AgentProfileArtwork {...props} avatar="agent-avatar:rocket:green" />);
    rerender(<AgentProfileArtwork {...props} avatar="agent-avatar:rocket:cyan" />);

    expect(mounts.count).toBe(1);
  });

  it('uploads a picture for the avatar and a cover, and saves the address of each', async () => {
    uploadWithProgress
      .mockResolvedValueOnce({ url: '/f/avatar' })
      .mockResolvedValueOnce({ url: '/f/cover' });
    const { container } = render(<AgentProfileArtwork {...props} />);

    fireEvent.click(screen.getByText('pick a picture'));
    await waitFor(() => expect(props.onAvatarChange).toHaveBeenCalledWith('/f/avatar'));

    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(['x'], 'cover.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(props.onBackgroundChange).toHaveBeenCalledWith('/f/cover'));
  });

  it('does not upload a picture over 1 MB', () => {
    const { container } = render(<AgentProfileArtwork {...props} />);

    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File([new Uint8Array(1024 * 1024 + 1)], 'big.png')] },
    });

    expect(uploadWithProgress).not.toHaveBeenCalled();
    expect(props.onBackgroundChange).not.toHaveBeenCalled();
  });
});
