'use client';

import { Link } from 'react-router';

import { customerPath, shortRef } from '@/northcx/shared/customers';
import { useCan } from '@/northcx/shared/data';
import { Fact } from '@/northcx/shared/Facts';
import { humanize } from '@/northcx/shared/format';
import type { QueueItem } from '@/northcx/shared/queue';

/** The agent and the customer an item is about. */
export const WhoFacts = ({ item }: { item: QueueItem }) => {
  const canOpenCustomer = useCan('customers:read');
  return (
    <>
      <Fact name={'Agent'} value={item.agentId ? humanize(item.agentId) : 'Not given'} />
      <Fact
        name={'Customer'}
        value={
          item.customerRef && canOpenCustomer ? (
            <Link to={customerPath(item.sessionId)}>{shortRef(item.customerRef)}</Link>
          ) : item.customerRef ? (
            shortRef(item.customerRef)
          ) : (
            'Not identified'
          )
        }
      />
    </>
  );
};
