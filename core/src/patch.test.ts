import { describe, it, expect } from 'vitest';
import { applyEdit, applyAll, undoPatch, undoEdit, diffLines, renderDiff } from './patch.js';
import { Comment } from './types.js';

const mkComment = (id: string, original: string, replacement: string, status: Comment['status'] = 'pending'): Comment => ({
  id,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  body: 'note',
  status,
  replies: [],
  suggestedEdit: { original, replacement },
});

describe('applyEdit', () => {
  it('applies a suggested edit and produces a diff', () => {
    const r = applyEdit('hello world\nfoo', { original: 'world', replacement: 'there' }, 'c1');
    expect(r.applied).toBe(true);
    expect(r.after).toBe('hello there<!-- vaultpatch:applied id="c1" -->\nfoo');
    expect(r.diff.some((l) => l.type === 'del' && l.line === 'hello world')).toBe(true);
    expect(r.diff.some((l) => l.type === 'add' && l.line.startsWith('hello there'))).toBe(true);
  });

  it('reports no-match without throwing', () => {
    const r = applyEdit('abc', { original: 'zzz', replacement: 'x' });
    expect(r.applied).toBe(false);
    expect(r.after).toBe('abc');
    expect(r.occurrences).toBe(0);
  });

  it('replaces all occurrences by default', () => {
    const r = applyEdit('a b a', { original: 'a', replacement: 'c' });
    expect(r.occurrences).toBe(2);
    expect(r.replaced).toBe(2);
    expect(r.after).toBe('c<!-- vaultpatch:applied id="" --> b c<!-- vaultpatch:applied id="" -->');
  });

  it('can replace only the first occurrence', () => {
    const r = applyEdit('a b a', { original: 'a', replacement: 'c' }, '', { all: false });
    expect(r.occurrences).toBe(2);
    expect(r.replaced).toBe(1);
    expect(r.after).toBe('c<!-- vaultpatch:applied id="" --> b a');
  });
});

describe('applyAll / undo', () => {
  it('applies pending edits in order and skips non-pending', () => {
    const md = 'one two\nthree four';
    const comments = [
      mkComment('c1', 'one', 'ONE'),
      mkComment('c2', 'three', 'THREE', 'applied'),
      mkComment('c3', 'four', 'FOUR'),
    ];
    const session = applyAll(md, comments, 'note.md');
    expect(session.current).toBe('ONE<!-- vaultpatch:applied id="c1" --> two\nthree FOUR<!-- vaultpatch:applied id="c3" -->');
    expect(session.applied.map((e) => e.commentId)).toEqual(['c1', 'c3']);
    expect(undoPatch(session)).toBe(md);
  });

  it('diffLines marks context/add/del', () => {
    const d = diffLines('a\nb', 'a\nc');
    expect(d.filter((l) => l.type === 'context')).toHaveLength(1);
    expect(d.filter((l) => l.type === 'del')).toHaveLength(1);
    expect(d.filter((l) => l.type === 'add')).toHaveLength(1);
    expect(renderDiff(d)).toContain('-b');
    expect(renderDiff(d)).toContain('+c');
  });
});

describe('patch edge cases', () => {
  it('undoEdit restores before-state', () => {
    const r = applyEdit('a b', { original: 'b', replacement: 'c' }, 'c1');
    expect(undoEdit(r)).toBe('a b');
  });

  it('applyAll with no pending comments returns original', () => {
    const session = applyAll('x', [mkComment('c1', 'x', 'y', 'applied')], 'n.md');
    expect(session.current).toBe('x');
    expect(session.applied).toHaveLength(0);
    expect(undoPatch(session)).toBe('x');
  });

  it('applyAll skips comments without suggestedEdit', () => {
    const c: Comment = { id: 'c1', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', body: 'b', status: 'pending', replies: [] };
    const session = applyAll('hello', [c], 'n.md');
    expect(session.current).toBe('hello');
    expect(session.applied).toHaveLength(0);
  });

  it('applyEdit with empty original is a no-op', () => {
    const r = applyEdit('abc', { original: 'a', replacement: '' });
    expect(r.applied).toBe(true);
    expect(r.after).toBe('<!-- vaultpatch:applied id="" -->bc');
  });

  it('diffLines handles empty before/after', () => {
    expect(diffLines('', '')).toEqual([{ type: 'context', line: '' }]);
    expect(diffLines('', 'a').some((l) => l.type === 'add')).toBe(true);
  });
});
