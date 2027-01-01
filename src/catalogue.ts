import type { Match, Query, Registry } from './common';
import { current, type Company, type Hit } from './companies';
import { backed, registeredEntity } from './research';
import { dbLibrary, storageReady } from './storage';

export type Source = Hit & { at: number; expired: boolean; listed: boolean; used: boolean };
export type Employer = { name: string; at: number; match: Match; sources: Source[]; expired: boolean };
export type Library = Registry & { employers: Employer[]; sqlite: boolean };

// Read only. The library uses the exact same evidence resolver as the Jobs
// badges, without calling research(), changing filters or reserving usage.
export async function librarySnapshot(reg: Registry, match: (q: Query) => Match): Promise<Library> {
  const data = await dbLibrary();
  const employers: Employer[] = [];
  for (const [id, value] of Object.entries(data)) {
    if (!id.startsWith('company:') && !id.startsWith('employer:')) continue;
    const record = value as Company;
    const name = record?.name || (id.startsWith('employer:') ? id.slice(9) : '');
    if (typeof name !== 'string' || !name || !Number.isFinite(record?.at) || !Array.isArray(record.hits))
      continue;
    const q = { name };
    const result = backed(match(q), q, record, match);
    const live = current(record);
    const sources: Source[] = [];
    record.hits.forEach((hit, index) => {
      const at = hit?.at ?? record.at;
      // Retain historical context until the next scheduled cleanup. An expired
      // source cannot support a current match, even when its entity is listed.
      if (!current({ at, hits: [hit] }, at)) return;
      const { type, kvk, legalName, url } = hit;
      sources.push({
        type,
        kvk,
        legalName,
        url,
        at,
        expired: !live?.hits.includes(hit),
        listed: !!registeredEntity(hit, match),
        used: result.evidenceIndex === index,
      });
    });
    sources.sort((a, b) => Number(b.used) - Number(a.used));
    employers.push({ name, at: record.at, match: result, sources, expired: !live });
  }
  return { date: reg.date, rows: reg.rows, employers, sqlite: !!(await storageReady()) };
}
