import {
  MemorySidecarStore,
  searchSidecars,
  exportCleanNote,
  type SearchFilter,
  type SearchResult,
  createSidecar,
  applyEdit,
  applyAll,
  undoEdit,
  undoPatch,
  type Comment,
  type Sidecar,
  type EditResult,
  type PatchSession,
  type SuggestedEdit,
  diffLines,
  type DiffLine,
} from '@vaultpatch/core';

/**
 * Thin adapter between the web UI and the framework-agnostic core.
 * Owns the store, the current note state, and the last-applied edit/session.
 */
export class VaultPatchAdapter {
  private store: MemorySidecarStore;
  private markdownCache = new Map<string, string>();
  notePath = '';
  markdown = '';
  sidecar: Sidecar = createSidecar('');
  lastEdit: EditResult | null = null;
  lastSession: PatchSession | null = null;

  constructor(store?: MemorySidecarStore) {
    this.store = store ?? new MemorySidecarStore();
  }

  async openNote(notePath: string, markdown: string): Promise<void> {
    if (this.notePath && this.notePath !== notePath && this.markdown) {
      this.markdownCache.set(this.notePath, this.markdown);
    }
    this.notePath = notePath;
    this.markdownCache.set(notePath, markdown);
    this.markdown = markdown;
    this.sidecar = await this.store.read(notePath);
    this.sidecar.notePath = notePath;
    this.lastEdit = null;
    this.lastSession = null;
  }

  hasCachedNote(notePath: string): boolean {
    return this.markdownCache.has(notePath);
  }

  /** Load a note by path, reusing cached markdown when available. */
  async loadNote(notePath: string): Promise<void> {
    if (notePath === this.notePath) return;
    const cached = this.markdownCache.get(notePath);
    await this.openNote(notePath, cached ?? '');
  }

  async persist(): Promise<void> {
    if (!this.notePath) return;
    this.sidecar.notePath = this.notePath;
    await this.store.write(this.sidecar);
  }

  pendingWithEdits(): Comment[] {
    return this.sidecar.comments.filter((c) => c.status === 'pending' && c.suggestedEdit);
  }

  async addComment(body: string, suggestedEdit?: SuggestedEdit): Promise<Comment> {
    const now = new Date().toISOString();
    const comment: Comment = {
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      body,
      status: 'pending',
      replies: [],
    };
    if (suggestedEdit && suggestedEdit.original) comment.suggestedEdit = suggestedEdit;
    this.sidecar.comments.push(comment);
    await this.persist();
    return comment;
  }

  async setStatus(id: string, status: Comment['status']): Promise<void> {
    const c = this.sidecar.comments.find((x) => x.id === id);
    if (!c) return;
    c.status = status;
    c.updatedAt = new Date().toISOString();
    await this.persist();
  }

  async applyComment(id: string): Promise<EditResult | null> {
    const c = this.sidecar.comments.find((x) => x.id === id);
    if (!c || !c.suggestedEdit || c.status !== 'pending') return null;
    const result = applyEdit(this.markdown, c.suggestedEdit, c.id);
    if (!result.applied) return result;
    this.markdown = result.after;
    this.lastEdit = result;
    this.lastSession = null;
    c.status = 'applied';
    c.updatedAt = new Date().toISOString();
    await this.persist();
    return result;
  }

  /** Apply all pending suggested edits. Returns the session, or null if none pending. */
  async applyAllPending(): Promise<PatchSession | null> {
    const pending = this.pendingWithEdits();
    if (pending.length === 0) return null;
    const session = applyAll(this.markdown, this.sidecar.comments, this.notePath);
    if (session.applied.length === 0) return null;
    this.markdown = session.current;
    this.lastSession = session;
    this.lastEdit = null;
    const appliedIds = new Set(session.applied.map((r) => r.commentId));
    const now = new Date().toISOString();
    for (const c of this.sidecar.comments) {
      if (appliedIds.has(c.id)) {
        c.status = 'applied';
        c.updatedAt = now;
      }
    }
    await this.persist();
    return session;
  }

  /** Undo the last batch session or single edit. */
  async undoLast(): Promise<boolean> {
    if (this.lastSession) {
      this.markdown = undoPatch(this.lastSession);
      const ids = new Set(this.lastSession.applied.map((r) => r.commentId));
      const now = new Date().toISOString();
      for (const c of this.sidecar.comments) {
        if (ids.has(c.id) && c.status === 'applied') {
          c.status = 'pending';
          c.updatedAt = now;
        }
      }
      this.lastSession = null;
      await this.persist();
      return true;
    }
    if (this.lastEdit) {
      this.markdown = undoEdit(this.lastEdit);
      const c = this.sidecar.comments.find((x) => x.id === this.lastEdit!.commentId);
      if (c) {
        c.status = 'pending';
        c.updatedAt = new Date().toISOString();
      }
      this.lastEdit = null;
      await this.persist();
      return true;
    }
    return false;
  }

  /** Diff for the most recent edit/session, or null. */
  lastDiff(): DiffLine[] | null {
    if (this.lastEdit) return this.lastEdit.diff;
    if (this.lastSession) return diffLines(this.lastSession.original, this.lastSession.current);
    return null;
  }

  /** Search comments across all sidecars in the store. */
  async searchAll(filter: SearchFilter): Promise<SearchResult[]> {
    const sidecars = await this.store.list();
    return searchSidecars(sidecars, filter);
  }

  /** Export the current note as a clean markdown string. */
  exportClean(opts: { applyPending?: boolean } = {}): string {
    return exportCleanNote(this.markdown, this.sidecar, opts);
  }
}
