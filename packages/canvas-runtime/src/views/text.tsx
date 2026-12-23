import { Alert, Badge, Tag } from '@lobehub/ui';

import type { CanvasView } from '../element';
import { Slot } from './shared';

export const textViews: Record<string, CanvasView> = {
  'northcx-alert': ({ props, slot }) => (
    <Alert description={<Slot slot={slot} />} title={props.title} type={props.type ?? 'info'} />
  ),
  'northcx-badge': ({ props }) => (
    <Badge count={props.count} status={props.status} text={props.text} />
  ),
  'northcx-tag': ({ props, slot }) => (
    <Tag color={props.color} shape={'round'}>
      <Slot slot={slot} />
    </Tag>
  ),
};
