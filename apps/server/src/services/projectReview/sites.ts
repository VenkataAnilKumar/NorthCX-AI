import { siteOriginMatches } from '@northcx/utils/siteOrigin';

import { ProjectSiteModel } from '@/database/models/projectReview';
import type { NorthCXDatabase } from '@/database/type';

export async function findSiteForOrigin(
  db: NorthCXDatabase,
  siteId: string,
  origin: string | null | undefined,
) {
  if (!origin) return null;
  const site = await new ProjectSiteModel(db).findById(siteId);
  if (!site || !site.origins.some((pattern) => siteOriginMatches(pattern, origin))) return null;
  return site;
}

export async function findSiteByAcceptanceId(db: NorthCXDatabase, acceptanceId: string) {
  return new ProjectSiteModel(db).findByAcceptanceId(acceptanceId);
}
