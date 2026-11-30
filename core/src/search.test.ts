import { describe, it, expect } from 'vitest';
import { searchSidecars, filterComments, exportCleanNote } from './search.js';
import { createSidecar, type Comment } from './types.js';

function comment(id: string, body: string, status: Comment['status'] = 'pending', original?: string): Comment {
  const now = new Date().toISOString();
  return {
    id, createdAt: now, updatedAt: now, body, status, replies: [],
    ...(original ? { suggestedEdit: { original, replacement: 'x' } } : {}),
  };
}

describe('searchSidecars', () => {
  it('filters by query across body and suggested edit', () => {
    const s1 = createSidecar('a.md');
    s1.comments.push(comment('1', 'fix typo', 'pending', 'teh'));
    s1.comments.push(comment('2', 'unrelated'));
    const s2 = createSidecar('b.md');
    s2.comments.push(comment('3', 'another fix'));
    const res = searchSidecars([s1, s2], { query: 'fix' });
    expect(res.map((r) => r.comment.id).sort()).toEqual(['1', '3']);
  });

  it('filters by status', () => {
    const s = createSidecar('a.md');
    s.comments.push(comment('1', 'a', 'pending'), comment('2', 'b', 'resolved'));
    expect(searchSidecars([s], { status: 'resolved' }).map((r) => r.comment.id)).toEqual(['2']);
  });

  it('matches suggested edit original text', () => {
    const s = createSidecar('a.md');
    s.comments.push(comment('1', 'note', 'pending', 'teh'));
    expect(searchSidecars([s], { query: 'teh' })).toHaveLength(1);
  });
});

describe('filterComments', () => {
  it('filters within a sidecar', () => {
    const s = createSidecar('a.md');
    s.comments.push(comment('1', 'alpha'), comment('2', 'beta'));
    expect(filterComments(s, { query: 'alpha' }).map((c) => c.id)).toEqual(['1']);
  });
});

describe('exportCleanNote', () => {
  it('strips vaultpatch markers', () => {
    const s = createSidecar('a.md');
    const md = 'Hello <!-- vaultpatch:id=1 -->world\n\n\n\nNext';
    expect(exportCleanNote(md, s)).toBe('Hello world\n\nNext');
  });

  it('applies pending edits when requested', () => {
    const s = createSidecar('a.md');
    s.comments.push(comment('1', 'fix', 'pending', 'teh'));
    const out = exportCleanNote('teh quick brown fox', s, { applyPending: true });
    expect(out).toBe('x quick brown fox');
  });
});
