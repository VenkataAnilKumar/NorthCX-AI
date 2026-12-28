/** `cust_293e908238b6ff50` → `Customer 293e90`. */
export const shortRef = (ref: string) => `Customer ${ref.replace('cust_', '').slice(0, 6)}`;

/** The page of the customer behind a conversation. The address never holds the customer's own identifier. */
export const customerPath = (sessionId: string) =>
  `/customers?conversation=${encodeURIComponent(sessionId)}`;
