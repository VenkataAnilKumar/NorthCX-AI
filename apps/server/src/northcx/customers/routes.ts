import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { CustomersApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(CustomersApi);

const customer = z.union([
  z.strictObject({ customerId: z.string().trim().min(1).max(200) }),
  z.strictObject({ sessionId: id }),
]);

export const customersRoutes = {
  /*
   * Looking a customer up is a mutation although it changes nothing: a query
   * would put the customer in the address of the request, and NorthCX writes
   * an audit entry for each one.
   */
  customer: personProcedure
    .input(customer)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.customer(input))),

  customersEnabled: connectedProcedure.query(({ ctx }) =>
    call(() => ctx.northcx.customersEnabled()),
  ),

  setCustomersEnabled: personProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.setCustomersEnabled(input.enabled))),

  findOrder: personProcedure
    .input(z.object({ orderNumber: z.string().trim().min(3).max(40) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.findOrder(input.orderNumber))),

  revealCustomer: personProcedure
    .input(z.object({ customer, reason: z.string().trim().min(10).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.revealCustomer(input.customer, input.reason)),
    ),

  addCustomerNote: personProcedure
    .input(z.object({ customer, note: z.string().trim().min(5).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.addCustomerNote(input.customer, input.note)),
    ),

  deleteCustomerNote: personProcedure
    .input(z.object({ customer, id }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.deleteCustomerNote(input.customer, input.id)),
    ),

  exportCustomer: personProcedure
    .input(z.object({ customer, reason: z.string().trim().min(10).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.exportCustomer(input.customer, input.reason)),
    ),

  eraseCustomer: personProcedure
    .input(z.object({ customer, reason: z.string().trim().min(10).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.eraseCustomer(input.customer, input.reason)),
    ),

  removeCustomerFact: personProcedure
    .input(z.object({ customer, id, reason: z.string().trim().min(5).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.removeCustomerFact(input.customer, input.id, input.reason)),
    ),
};
