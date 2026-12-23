'use client';

import { Flexbox } from '@lobehub/ui';
import { memo } from 'react';
import urlJoin from 'url-join';

import ShareButton from '../../../../features/ShareButton';
import { useDetailContext } from '../../DetailProvider';
import ForkGroupAndChat from './ForkGroupAndChat';

const ActionButton = memo<{ mobile?: boolean }>(({ mobile }) => {
  const { avatar, title, description, tags, identifier } = useDetailContext();

  return (
    <Flexbox horizontal align={'center'} gap={8}>
      <ForkGroupAndChat mobile={mobile} />
      {identifier && (
        <ShareButton
          meta={{
            avatar,
            desc: description,
            hashtags: tags,
            title,
            url: urlJoin(window.location.origin, '/community/group_agent', identifier),
          }}
        />
      )}
    </Flexbox>
  );
});

export default ActionButton;
