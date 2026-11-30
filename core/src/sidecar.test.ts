import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MemorySidecarStore, sidecarPathFor, parseSidecarYaml, serializeSidecar } from './sidecar.js';
import { FsSidecarStore } from './sidecar-fs.js';
import { createSidecar, Sidecar } from './types.js';

describe('sidecarPathFor', () => {
  it('appends .vaultpatch.yaml', () => {
    expect(sidecarPathFor('notes/a.md')).toBe('notes/a.md.vaultpatch.yaml');
  });
});

describe('parse/serialize round-trip', () => {
  it('round-trips a sidecar', () => {
    const s: Sidecar = {
      version: 1,
      notePath: 'n.md',
      comments: [{
        id: 'c1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        body: 'fix this', status: 'pending', replies: [],
        suggestedEdit: { original: 'foo', replacement: 'bar' },
      }],
    };
    const text = serializeSidecar(s);
    expect(parseSidecarYaml(text)).toEqual(s);
  });

  it('parses empty text as empty sidecar', () => {
    expect(parseSidecarYaml('').comments).toEqual([]);
  });
});

describe('MemorySidecarStore', () => {
  it('creates missing sidecar on read and round-trips write', async () => {
    const store = new MemorySidecarStore();
    const s = await store.read('a.md');
    expect(s.notePath).toBe('a.md');
    expect(s.comments).toEqual([]);
    s.comments.push({ id: 'x', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), body: 'b', status: 'pending', replies: [] });
    await store.write(s);
    expect((await store.read('a.md')).comments).toHaveLength(1);
    expect(await store.list()).toHaveLength(1);
    await store.delete('a.md');
    expect(await store.list()).toHaveLength(0);
  });
});

describe('FsSidecarStore', () => {
  let dir: string;
  beforeEach(async () => { dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vp-')); });
  afterEach(async () => { await fs.rm(dir, { recursive: true, force: true }); });

  it('reads missing sidecar as empty', async () => {
    const store = new FsSidecarStore(dir);
    const s = await store.read('sub/note.md');
    expect(s).toEqual({ version: 1, notePath: 'sub/note.md', comments: [] });
  });

  it('writes, reads, lists, deletes', async () => {
    const store = new FsSidecarStore(dir);
    const s = createSidecar('sub/note.md');
    s.comments.push({ id: 'c1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), body: 'hi', status: 'pending', replies: [] });
    await store.write(s);
    const raw = await fs.readFile(path.join(dir, 'sub/note.md.vaultpatch.yaml'), 'utf8');
    expect(raw).toContain('notePath: sub/note.md');
    expect((await store.read('sub/note.md')).comments).toHaveLength(1);
    expect(await store.list()).toHaveLength(1);
    await store.delete('sub/note.md');
    expect(await store.list()).toHaveLength(0);
  });
});

describe('sidecar round-trip edge cases', () => {
  it('round-trips comments with replies and no suggested edit', () => {
    const s: Sidecar = {
      version: 1,
      notePath: 'n.md',
      comments: [{
        id: 'c1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        body: 'note', status: 'resolved',
        replies: [{ id: 'r1', author: 'reviewer', body: 'ack', createdAt: new Date().toISOString() }],
      }],
    };
    expect(parseSidecarYaml(serializeSidecar(s))).toEqual(s);
  });

  it('FsSidecarStore rejects path escape', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vp-'));
    try {
      const store = new FsSidecarStore(dir);
      await expect(store.read('../outside.md')).rejects.toThrow(/escapes/);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('FsSidecarStore list normalizes path separators in notePath', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vp-'));
    try {
      const store = new FsSidecarStore(dir);
      await store.write({ version: 1, notePath: 'sub/dir/note.md', comments: [] });
      const list = await store.list();
      expect(list).toHaveLength(1);
      expect(list[0]?.notePath).toBe('sub/dir/note.md');
      expect(list[0]?.notePath).not.toContain('\\');
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('FsSidecarStore list returns empty for missing root', async () => {
    const store = new FsSidecarStore(path.join(os.tmpdir(), 'vp-nonexistent-' + Date.now()));
    expect(await store.list()).toEqual([]);
  });
});
