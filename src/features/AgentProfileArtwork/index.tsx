'use client';

import {
  ActionIcon,
  Button,
  Center,
  createStaticStyles,
  cssVar,
  Flexbox,
  Text,
  toast,
  Tooltip,
} from '@lobehub/ui';
import { Trash2, UploadIcon } from 'lucide-react';
import { memo, useCallback, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import AgentAvatar from '@/components/AgentAvatar';
import { createAgentCharacterTab } from '@/components/AgentAvatar/pickerTab';
import EmojiPicker from '@/components/EmojiPicker';
import { createAgentPersonaTab } from '@/features/ChiefAgent/PersonaTab';
import { useFileStore } from '@/store/file';

import { openFilePicker, resolveAgentBackground } from './utils';

const MAX_ARTWORK_SIZE = 1024 * 1024;

type ArtworkKind = 'avatar' | 'background';

const styles = createStaticStyles(({ css }) => ({
  avatar: css`
    position: absolute;
    z-index: 4;
    inset-block-end: 0;
    inset-inline-start: 24px;

    border: 4px solid ${cssVar.colorBgContainer};
    border-radius: calc(${cssVar.borderRadiusLG} + 4px);

    background: ${cssVar.colorBgContainer};
  `,
  background: css`
    position: relative;

    overflow: hidden;

    /* The cover bleeds flush to the pane edges, so rounded corners would leave
       bare notches in the two narrow strips where it meets them. */
    width: calc(100% + 32px);
    height: 160px;
    margin-inline: -16px;

    background: transparent;
    background-position: center;
    background-size: cover;

    transition: height ${cssVar.motionDurationMid};
  `,
  backgroundActions: css`
    position: absolute;
    z-index: 2;
    inset-block-start: 12px;
    inset-inline-end: 12px;

    opacity: 0;

    transition: opacity ${cssVar.motionDurationFast};

    .agent-background:hover &,
    .agent-background:focus-within & {
      opacity: 1;
    }
  `,
  compactBackground: css`
    height: 80px;
  `,
  emptyBackgroundActions: css`
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity ${cssVar.motionDurationFast};

    .agent-background:hover &,
    .agent-background:focus-within & {
      opacity: 1;
    }
  `,
  emptyBackgroundHint: css`
    color: ${cssVar.colorTextSecondary};
  `,
  visuallyHiddenInput: css`
    pointer-events: none;

    position: fixed;

    overflow: hidden;

    width: 1px;
    height: 1px;

    opacity: 0;
  `,
  scrim: css`
    position: absolute;
    inset: 0;
    background: linear-gradient(to bottom, transparent 45%, rgb(0 0 0 / 16%));
  `,
}));

interface AgentProfileArtworkProps {
  agentId: string;
  avatar?: string | null;
  background?: string | null;
  canEdit: boolean;
  locale: string;
  name?: string | null;
  onAvatarChange: (avatar: string | null) => void;
  onBackgroundChange: (background: string | null) => void;
  title?: string | null;
}

export const AgentProfileArtwork = memo<AgentProfileArtworkProps>(
  ({
    avatar,
    agentId,
    background,
    canEdit,
    locale,
    name,
    title,
    onAvatarChange,
    onBackgroundChange,
  }) => {
    const { t } = useTranslation('setting');
    const uploadWithProgress = useFileStore((s) => s.uploadWithProgress);
    const backgroundInputRef = useRef<HTMLInputElement>(null);
    const backgroundInputId = useId();
    const [uploading, setUploading] = useState<ArtworkKind | null>(null);
    const backgroundUrl = resolveAgentBackground(background);

    const openBackgroundFilePicker = useCallback(() => {
      const input = backgroundInputRef.current;
      if (!input) return;

      openFilePicker(input);
    }, []);

    const upload = useCallback(
      async (kind: ArtworkKind, file: File) => {
        if (!canEdit) return;
        if (file.size > MAX_ARTWORK_SIZE) {
          toast.error(t('settingAgent.artwork.sizeExceeded'));
          return;
        }

        setUploading(kind);
        try {
          const result = await uploadWithProgress({ file });
          if (!result?.url) throw new Error('Upload returned no URL');
          if (kind === 'avatar') onAvatarChange(result.url);
          else onBackgroundChange(result.url);
        } catch (error) {
          console.error('Failed to upload agent artwork:', error);
          toast.error(t('settingAgent.artwork.uploadFailed'));
        } finally {
          setUploading(null);
        }
      },
      [canEdit, onAvatarChange, onBackgroundChange, t, uploadWithProgress],
    );

    return (
      <div style={{ paddingBlockEnd: 36, position: 'relative' }}>
        <div
          className={`${styles.background} ${!backgroundUrl ? styles.compactBackground : ''} agent-background`}
          style={{ backgroundImage: backgroundUrl ? `url(${backgroundUrl})` : undefined }}
        >
          {backgroundUrl ? <div className={styles.scrim} /> : null}
          {!backgroundUrl && canEdit ? (
            <Center className={styles.emptyBackgroundActions}>
              <Flexbox align={'center'} gap={8}>
                <Text className={styles.emptyBackgroundHint}>
                  {t('settingAgent.artwork.background.emptyHint')}
                </Text>
                <Button
                  icon={UploadIcon}
                  loading={uploading === 'background'}
                  size={'small'}
                  onClick={openBackgroundFilePicker}
                >
                  {t('settingAgent.artwork.background.upload')}
                </Button>
              </Flexbox>
            </Center>
          ) : null}
          {backgroundUrl && canEdit ? (
            <Flexbox horizontal className={styles.backgroundActions} gap={4}>
              <Tooltip title={t('settingAgent.artwork.background.upload')}>
                <ActionIcon
                  glass
                  icon={UploadIcon}
                  loading={uploading === 'background'}
                  onClick={openBackgroundFilePicker}
                />
              </Tooltip>
              <Tooltip title={t('settingAgent.artwork.background.remove')}>
                <ActionIcon glass icon={Trash2} onClick={() => onBackgroundChange(null)} />
              </Tooltip>
            </Flexbox>
          ) : null}
        </div>
        <div className={styles.avatar}>
          {/* Not keyed by the avatar: a remount would close the popup on every
              character pick. The trigger's AgentAvatar resets a broken image
              itself when the url changes. */}
          <EmojiPicker
            allowDelete={canEdit && !!avatar}
            allowUpload={canEdit}
            loading={uploading === 'avatar'}
            locale={locale}
            open={canEdit ? undefined : false}
            popupClassName="agent-avatar-artwork-picker"
            popupProps={{ placement: 'bottomLeft' }}
            shape={'square'}
            size={72}
            value={avatar || undefined}
            // Without an avatar of its own the trigger shows the agent's generated
            // character, the same one every other agent avatar draws.
            customRender={() => (
              <AgentAvatar
                agentId={agentId}
                avatar={avatar}
                className={'lobe-emoji-picker-avatar'}
                name={name || title}
                size={72}
              />
            )}
            customTabs={[
              createAgentCharacterTab(agentId),
              createAgentPersonaTab(t('settingAgent.avatar.persona', { ns: 'setting' })),
            ]}
            onChange={(value) => onAvatarChange(value)}
            onDelete={() => onAvatarChange(null)}
            onUpload={(file) => void upload('avatar', file)}
          />
        </div>
        <input
          accept="image/*"
          aria-label={t('settingAgent.artwork.background.upload')}
          className={styles.visuallyHiddenInput}
          id={backgroundInputId}
          ref={backgroundInputRef}
          tabIndex={-1}
          type="file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void upload('background', file);
          }}
        />
      </div>
    );
  },
);

AgentProfileArtwork.displayName = 'AgentProfileArtwork';

export { resolveAgentBackground } from './utils';
