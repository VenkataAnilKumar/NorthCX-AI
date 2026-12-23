'use client';

import { BRANDING_NAME } from '@lobechat/business-const';
import { Button, Flexbox, Text } from '@lobehub/ui';
import { HandIcon, HeadsetIcon, MessageCircleIcon } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { ProductLogo } from '@/components/Branding';
import { ICON_DISPLAY_SIZE } from '@/const/iconSize';
import { ActorTile } from '@/features/NorthCX/actor';

const ROWS = [
  { actor: 'agent', icon: HeadsetIcon, key: 'answer' },
  { actor: 'person', icon: HandIcon, key: 'approve' },
  { actor: 'person', icon: MessageCircleIcon, key: 'takeOver' },
] as const;

const WelcomeStep = memo<{ onNext: () => void }>(({ onNext }) => {
  const { t } = useTranslation('onboarding');

  return (
    <Flexbox gap={28}>
      <ProductLogo size={ICON_DISPLAY_SIZE.xl} />
      <Flexbox gap={8}>
        <Text as={'h1'} fontSize={28} weight={'bold'}>
          {t('welcome.title', { appName: BRANDING_NAME })}
        </Text>
        <Text as={'p'} type={'secondary'}>
          {t('welcome.desc')}
        </Text>
      </Flexbox>
      <Flexbox gap={20}>
        {ROWS.map(({ actor, icon, key }) => (
          <Flexbox horizontal gap={14} key={key}>
            <ActorTile actor={actor} icon={icon} />
            <Flexbox gap={2}>
              <Text as={'h2'} fontSize={16}>
                {t(`welcome.${key}.title`)}
              </Text>
              <Text as={'p'} type={'secondary'}>
                {t(`welcome.${key}.desc`)}
              </Text>
            </Flexbox>
          </Flexbox>
        ))}
      </Flexbox>
      <Button size={'large'} style={{ maxWidth: 240 }} type={'primary'} onClick={onNext}>
        {t('welcome.next')}
      </Button>
    </Flexbox>
  );
});

WelcomeStep.displayName = 'WelcomeStep';

export default WelcomeStep;
