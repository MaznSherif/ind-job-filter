export const SOURCE = 'https://ind.nl/en/public-register-recognised-sponsors/public-register-work';
export const kinds = ['listed', 'related', 'possible', 'none'] as const;
export type Kind = (typeof kinds)[number];
export type Settings = { enabled: boolean; show: Record<Kind, boolean> };
export type Row = [name: string, kvk: string];
export type Registry = { date: string; rows: Row[] };
export type Query = { name: string; kvk?: string };
export type Match = {
  kind: Kind;
  label: string;
  why: string;
  rows: Row[];
  total: number;
  source?: string;
  research?: boolean;
  evidenceIndex?: number;
  // Preserve the difference between a legal name, a domain brand, and a conflict.
  basis?: 'domain' | 'ambiguous' | 'conflict';
};
export type Status = { date: string; count: number; checked?: number; error?: string };
export function settings(raw?: Partial<Settings>): Settings {
  return {
    enabled: raw?.enabled !== false,
    show: { listed: true, related: true, possible: true, none: true, ...(raw?.show || {}) },
  };
}
export function displayDate(iso: string) {
  return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
