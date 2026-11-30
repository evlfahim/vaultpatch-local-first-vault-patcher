import { describe, it, expect } from 'vitest';
import { CommentSchema, SidecarSchema, createSidecar, parseSidecar } from './types.js';

describe('types', () => {
  it('parses a valid sidecar', () => {
    const s = parseSidecar({
      version: 1,
      notePath: 'notes/a.md',
      comments: [
        {
          id: 'c1',
          createdAt: '2026-12-01T03:00:00Z',
          updatedAt: '2026-12-01T03:00:00Z',
          body: 'fix this',
          suggestedEdit: { original: 'foo', replacement: 'bar' },
          status: 'pending',
          replies: [],
        },
      ],
    });
    expect(s.comments).toHaveLength(1);
    expect(s.comments[0]!.suggestedEdit?.replacement).toBe('bar');
  });

  it('rejects invalid sidecar', () => {
    expect(SidecarSchema.safeParse({ notePath: '' }).success).toBe(false);
    expect(CommentSchema.safeParse({ id: '', createdAt: 'x', updatedAt: 'y', body: 'b' }).success).toBe(false);
  });

  it('createSidecar makes empty sidecar', () => {
    const s = createSidecar('n.md');
    expect(s.version).toBe(1);
    expect(s.comments).toEqual([]);
  });
});
