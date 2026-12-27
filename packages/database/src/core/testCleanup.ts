import { inArray } from 'drizzle-orm';

import { users } from '../schemas';
import type { NorthCXDatabase } from '../type';

/** Deletes test users and everything that goes with them; without ids, every user. */
export const deleteTestUsers = async (db: NorthCXDatabase, ids?: string[]) => {
  await db.delete(users).where(ids ? inArray(users.id, ids) : undefined);
};
