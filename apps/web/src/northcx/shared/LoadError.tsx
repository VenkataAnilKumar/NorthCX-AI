'use client';

import { Button, Center, Text } from '@lobehub/ui';
import { memo } from 'react';

const LoadError = memo<{ error: Error; onRetry: () => void }>(({ error, onRetry }) => (
  <Center flex={1} gap={12} padding={24} role={'alert'}>
    <Text strong>This could not be loaded</Text>
    <Text type={'secondary'}>{error.message}</Text>
    <Button onClick={onRetry}>Try again</Button>
  </Center>
));

export default LoadError;
