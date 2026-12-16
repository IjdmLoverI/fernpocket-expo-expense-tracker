import type { SqlDriver } from './driver';

export interface RepoContext {
  db: SqlDriver;
  now: () => Date;
  newId: () => string;
}

export function timestamp(ctx: RepoContext): string {
  return ctx.now().toISOString();
}

/** Escapes LIKE wildcards so a search for "50%" matches the text literally. */
export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}
