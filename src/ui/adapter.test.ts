import { describe, it, expect } from 'vitest';
import { VaultPatchAdapter } from './adapter';

describe('VaultPatchAdapter', () => {
  it('applies all pending edits and undoes the session', async () => {
    const a = new VaultPatchAdapter();
    await a.openNote('note.md', 'foo bar baz');
    await a.addComment('fix foo', { original: 'foo', replacement: 'FOO' });
    await a.addComment('fix bar', { original: 'bar', replacement: 'BAR' });
    const session = await a.applyAllPending();
    expect(session?.applied.length).toBe(2);
    expect(a.markdown.replace(/<!-- vaultpatch:applied[^>]*-->/g, '')).toBe('FOO BAR baz');
    expect(a.sidecar.comments.every((c) => c.status === 'applied')).toBe(true);
    await a.undoLast();
    expect(a.markdown).toBe('foo bar baz');
    expect(a.sidecar.comments.every((c) => c.status === 'pending')).toBe(true);
  });

  it('applies a single comment and undoes it', async () => {
    const a = new VaultPatchAdapter();
    await a.openNote('n.md', 'hello world');
    const c = await a.addComment('fix', { original: 'world', replacement: 'WORLD' });
    const r = await a.applyComment(c.id);
    expect(r?.applied).toBe(true);
    expect(a.markdown.replace(/<!-- vaultpatch:applied[^>]*-->/g, '')).toBe('hello WORLD');
    await a.undoLast();
    expect(a.markdown).toBe('hello world');
  });
});
