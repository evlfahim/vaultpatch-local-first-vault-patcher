import { Comment, Sidecar } from './types.js';
import { applyAll } from './patch.js';

export interface SearchFilter {
  /** Case-insensitive substring matched against comment body and suggested edit text. */
  query?: string;
  /** Restrict to a single status (or 'all'). */
  status?: Comment['status'] | 'all';
}

export interface SearchResult {
  notePath: string;
  comment: Comment;
}

function matches(comment: Comment, filter: SearchFilter): boolean {
  if (filter.status && filter.status !== 'all' && comment.status !== filter.status) return false;
  const q = filter.query?.trim().toLowerCase();
  if (!q) return true;
  const hay = [comment.body, comment.suggestedEdit?.original ?? '', comment.suggestedEdit?.replacement ?? '']
    .join('\n')
    .toLowerCase();
  return hay.includes(q);
}

/** Search comments across a set of sidecars. */
export function searchSidecars(sidecars: Sidecar[], filter: SearchFilter = {}): SearchResult[] {
  const out: SearchResult[] = [];
  for (const s of sidecars) {
    for (const c of s.comments) {
      if (matches(c, filter)) out.push({ notePath: s.notePath, comment: c });
    }
  }
  return out;
}

/** Filter comments within a single sidecar. */
export function filterComments(sidecar: Sidecar, filter: SearchFilter = {}): Comment[] {
  return sidecar.comments.filter((c) => matches(c, filter));
}

/**
 * Export a clean note: inline vaultpatch HTML comment markers stripped,
 * and (optionally) pending suggested edits applied.
 */
export function exportCleanNote(
  markdown: string,
  sidecar: Sidecar,
  opts: { applyPending?: boolean } = {}
): string {
  let text = markdown.replace(/<!--\s*vaultpatch:[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (opts.applyPending) {
    const session = applyAll(text, sidecar.comments, sidecar.notePath);
    text = session.current;
  }
  text = text.replace(/<!--\s*vaultpatch:[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return text;
}
