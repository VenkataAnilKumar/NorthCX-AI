'use client';

import { Button, Result, Text } from '@lobehub/ui';
import { CircleAlertIcon, FolderOpenIcon, Hourglass } from 'lucide-react';
import { memo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import StatusIcon from '@/components/StatusIcon';
import SupportContactLink from '@/components/SupportContactLink';
import { ICON_DISPLAY_SIZE } from '@/const/iconSize';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';

interface StatusPageProps {
  status: 'unpublished' | 'archived' | 'deprecated';
}

const StatusPage = memo<StatusPageProps>(({ status }) => {
  const navigate = useWorkspaceAwareNavigate();
  const { t } = useTranslation('discover');

  const handleBackToMarket = () => {
    navigate('/marketplace/agent');
  };

  // Under review status
  if (status === 'unpublished') {
    return (
      <div
        style={{
          alignItems: 'center',
          display: 'flex',
          flex: 1,
          justifyContent: 'center',
          minHeight: '60vh',
          padding: '20px',
        }}
      >
        <Result
          icon={<StatusIcon icon={Hourglass} size={ICON_DISPLAY_SIZE.xxxl} />}
          extra={
            <Button size={'large'} variant="primary" onClick={handleBackToMarket}>
              {t('assistants.status.backToMarket')}
            </Button>
          }
          subTitle={
            <Text fontSize={16} type={'secondary'}>
              <Trans
                i18nKey="assistants.status.unpublished.subtitle"
                ns="discover"
                components={{
                  email: <SupportContactLink />,
                }}
              />
            </Text>
          }
          title={
            <Text fontSize={28} weight={'bold'}>
              {t('assistants.status.unpublished.title')}
            </Text>
          }
        />
      </div>
    );
  }

  // Archived/rejected status
  const isArchived = status === 'archived';
  const statusKey = isArchived ? 'archived' : 'deprecated';
  const statusIcon = isArchived ? (
    <FolderOpenIcon color={'#8c8c8c'} />
  ) : (
    <CircleAlertIcon color={'#ff4d4f'} />
  );

  return (
    <div
      style={{
        alignItems: 'center',
        display: 'flex',
        flex: 1,
        justifyContent: 'center',
        minHeight: '60vh',
        padding: '20px',
      }}
    >
      <Result
        icon={statusIcon}
        title={t(`assistants.status.${statusKey}.title`)}
        extra={
          <Button variant="primary" onClick={handleBackToMarket}>
            {t('assistants.status.backToMarket')}
          </Button>
        }
        subTitle={
          <div style={{ color: '#666', lineHeight: 1.6 }}>
            <p>{t(`assistants.status.${statusKey}.subtitle`)}</p>
            <ul style={{ margin: '16px 0', paddingLeft: '20px', textAlign: 'left' }}>
              <li>{t(`assistants.status.${statusKey}.reasons.owner`)}</li>
              <li>{t(`assistants.status.${statusKey}.reasons.official`)}</li>
            </ul>
            <p>
              <Trans
                i18nKey="assistants.status.support"
                ns="discover"
                components={{
                  email: <SupportContactLink />,
                }}
              />
            </p>
          </div>
        }
      />
    </div>
  );
});

export default StatusPage;
