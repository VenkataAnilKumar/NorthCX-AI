import { describe, expect, it } from 'vitest';

import { customerPath } from './customers';

describe('customerPath', () => {
  it('names the conversation, with nothing in it that could change the address', () => {
    expect(customerPath('chat/1&x=2')).toBe('/customers?conversation=chat%2F1%26x%3D2');
  });
});
