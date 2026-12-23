'use client';

import { BRANDING_NAME } from '@lobechat/business-const';
import { isDesktop } from '@lobechat/const';
import { Divider, Flexbox } from '@lobehub/ui';
import { Form } from '@lobehub/ui/form';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { GITHUB, UPSTREAM_GITHUB } from '@/const/url';

import AboutList from './AboutList';
import ItemLink from './ItemLink';
import UpdateChannel from './UpdateChannel';
import Version from './Version';

const About = memo<{ mobile?: boolean }>(({ mobile }) => {
  const { t } = useTranslation('common');

  return (
    <Form.Group
      collapsible={false}
      style={{ maxWidth: '1024px', width: '100%' }}
      title={`${t('about')} ${BRANDING_NAME}`}
      variant={'filled'}
    >
      <Flexbox gap={20} paddingBlock={20} width={'100%'}>
        <Version mobile={mobile} />
        {isDesktop && <UpdateChannel mobile={mobile} />}
        <Divider style={{ marginBlock: 0 }} />
        <AboutList
          ItemRender={ItemLink}
          items={[
            { href: GITHUB, label: 'GitHub', value: 'github' },
            {
              href: UPSTREAM_GITHUB,
              label: 'Based on LobeHub (LobeHub Community License)',
              value: 'upstream',
            },
          ]}
        />
      </Flexbox>
    </Form.Group>
  );
});

export default About;
