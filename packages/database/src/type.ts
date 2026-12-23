import type { NeonDatabase } from 'drizzle-orm/neon-serverless';

import type * as schema from './schemas';

export type NorthCXDatabaseSchema = typeof schema;

export type NorthCXDatabase = NeonDatabase<NorthCXDatabaseSchema>;

export type Transaction = Parameters<Parameters<NorthCXDatabase['transaction']>[0]>[0];
