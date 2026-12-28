import type { NorthCXCustomerTarget } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  addCustomerNote: (customer: NorthCXCustomerTarget, note: string) =>
    lambdaClient.northcx.addCustomerNote.mutate({ customer, note }),
  customer: (target: NorthCXCustomerTarget) => lambdaClient.northcx.customer.mutate(target),
  customersEnabled: () => lambdaClient.northcx.customersEnabled.query(),
  deleteCustomerNote: (customer: NorthCXCustomerTarget, id: string) =>
    lambdaClient.northcx.deleteCustomerNote.mutate({ customer, id }),
  eraseCustomer: (customer: NorthCXCustomerTarget, reason: string) =>
    lambdaClient.northcx.eraseCustomer.mutate({ customer, reason }),
  exportCustomer: (customer: NorthCXCustomerTarget, reason: string) =>
    lambdaClient.northcx.exportCustomer.mutate({ customer, reason }),
  findOrder: (orderNumber: string) => lambdaClient.northcx.findOrder.mutate({ orderNumber }),
  removeCustomerFact: (customer: NorthCXCustomerTarget, id: string, reason: string) =>
    lambdaClient.northcx.removeCustomerFact.mutate({ customer, id, reason }),
  revealCustomer: (customer: NorthCXCustomerTarget, reason: string) =>
    lambdaClient.northcx.revealCustomer.mutate({ customer, reason }),
  setCustomersEnabled: (enabled: boolean) =>
    lambdaClient.northcx.setCustomersEnabled.mutate({ enabled }),
};
