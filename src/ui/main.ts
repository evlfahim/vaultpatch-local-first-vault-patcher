import './styles.css';
import { VaultPatchAdapter } from './adapter';
import { countOccurrences } from '@vaultpatch/core';
import type { Comment } from '@vaultpatch/core';

const adapter = new VaultPatchAdapter();

interface AppState {
  selectedCommentId: string | null;
}

const state: AppState = { selectedCommentId: null };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fileInput = $<HTMLInputElement>('file-input');
const currentFile = $('current-file');
const editor = $<HTMLTextAreaElement>('editor');
const applyBtn = $<HTMLButtonElement>('apply-btn');
const applyAllBtn = $<HTMLButtonElement>('apply-all-btn');
const undoBtn = $<HTMLButtonElement>('undo-btn');
const diffPreview = $('diff-preview');
const statusLine = $('status-line');
const commentForm = $<HTMLFormElement>('comment-form');
const newBody = $<HTMLTextAreaElement>('new-body');
const newOriginal = $<HTMLInputElement>('new-original');
const newReplacement = $<HTMLInputElement>('new-replacement');
const commentList = $('comment-list');
const searchInput = $<HTMLInputElement>('search-input');
const statusFilter = $<HTMLSelectElement>('status-filter');
const searchResults = $('search-results');
const exportBtn = $<HTMLButtonElement>('export-btn');
const shortcutsBtn = $<HTMLButtonElement>('shortcuts-btn');
const shortcutsOverlay = $('shortcuts-overlay');
const shortcutsClose = $<HTMLButtonElement>('shortcuts-close');

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function render() {
  currentFile.textContent = adapter.notePath || 'No note open';
  editor.value = adapter.markdown;
  editor.disabled = !adapter.notePath;
  const pending = adapter.pendingWithEdits();
  applyBtn.disabled = !adapter.notePath || pending.length === 0;
  applyAllBtn.disabled = !adapter.notePath || pending.length === 0;
  undoBtn.disabled = !adapter.lastEdit && !adapter.lastSession;
  renderStatusLine();
  renderDiffPreview();
  renderComments();
}

function renderStatusLine() {
  if (adapter.lastEdit) {
    const r = adapter.lastEdit;
    statusLine.textContent = r.applied
      ? `Applied: replaced ${r.replaced} of ${r.occurrences} occurrence${r.occurrences === 1 ? '' : 's'}.`
      : 'No match found.';
    statusLine.hidden = false;
    return;
  }
  if (adapter.lastSession) {
    const total = adapter.lastSession.applied.reduce((n, r) => n + r.replaced, 0);
    statusLine.textContent = `Applied ${adapter.lastSession.applied.length} edit${adapter.lastSession.applied.length === 1 ? '' : 's'} (${total} replacement${total === 1 ? '' : 's'}).`;
    statusLine.hidden = false;
    return;
  }
  statusLine.hidden = true;
  statusLine.textContent = '';
}

function renderDiffPreview() {
  const diff = adapter.lastDiff();
  if (!diff) {
    diffPreview.hidden = true;
    diffPreview.innerHTML = '';
    return;
  }
  diffPreview.hidden = false;
  diffPreview.innerHTML = diff
    .map((l) => `<div class="diff-line ${l.type}">${escapeHtml((l.type === 'add' ? '+' : l.type === 'del' ? '-' : ' ') + l.line)}</div>`)
    .join('');
}

function renderComments() {
  const q = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value as 'all' | Comment['status'];
  const comments = adapter.sidecar.comments.filter((c) => {
    if (status !== 'all' && c.status !== status) return false;
    if (!q) return true;
    const hay = [c.body, c.suggestedEdit?.original ?? '', c.suggestedEdit?.replacement ?? ''].join('\n').toLowerCase();
    return hay.includes(q);
  });
  if (comments.length === 0) {
    commentList.innerHTML = '<li class="empty">No comments yet. Select text, add a comment, and apply suggested edits.</li>';
    return;
  }
  commentList.innerHTML = '';
  for (const c of comments) {
    const li = document.createElement('li');
    li.className = 'comment-item';
    if (c.id === state.selectedCommentId) li.style.outline = '1px solid var(--accent)';
    const occ = c.suggestedEdit ? countOccurrences(adapter.markdown, c.suggestedEdit.original) : 0;
    const occBadge = c.suggestedEdit && c.status === 'pending'
      ? `<span class="occ-badge" title="Occurrences of the original text in the note">${occ}×</span>`
      : '';
    const suggested = c.suggestedEdit
      ? `<div class="suggested"><span class="orig">− ${escapeHtml(c.suggestedEdit.original)}</span>${occBadge}<br><span class="repl">+ ${escapeHtml(c.suggestedEdit.replacement)}</span></div>`
      : '';
    li.innerHTML = `
      <div class="meta"><span class="badge ${c.status}">${c.status}</span><span class="meta-time">${new Date(c.createdAt).toLocaleString()}</span></div>
      <div class="comment-body">${escapeHtml(c.body)}</div>
      ${suggested}
      <div class="comment-actions"></div>`;
    const actions = li.querySelector('.comment-actions')!;
    if (c.status === 'pending' && c.suggestedEdit) {
      const apply = document.createElement('button');
      apply.className = 'btn small primary';
      apply.textContent = 'Apply';
      apply.onclick = () => applyComment(c.id);
      actions.appendChild(apply);
    }
    if (c.status === 'pending') {
      const resolve = document.createElement('button');
      resolve.className = 'btn small';
      resolve.textContent = 'Resolve';
      resolve.onclick = () => setStatus(c.id, 'resolved');
      actions.appendChild(resolve);
      const dismiss = document.createElement('button');
      dismiss.className = 'btn small';
      dismiss.textContent = 'Dismiss';
      dismiss.onclick = () => setStatus(c.id, 'dismissed');
      actions.appendChild(dismiss);
    }
    li.onclick = (e) => {
      if ((e.target as HTMLElement).tagName === 'BUTTON') return;
      state.selectedCommentId = c.id;
      renderComments();
    };
    commentList.appendChild(li);
  }
}

async function refreshSearchResults() {
  const q = searchInput.value.trim();
  const status = statusFilter.value as 'all' | Comment['status'];
  if (!q && status === 'all') { searchResults.hidden = true; searchResults.innerHTML = ''; return; }
  const results = await adapter.searchAll({ query: q || undefined, status });
  searchResults.hidden = false;
  if (results.length === 0) { searchResults.innerHTML = '<div class="sr-item">No matching comments.</div>'; return; }
  searchResults.innerHTML = '';
  for (const r of results) {
    const div = document.createElement('div');
    div.className = 'sr-item';
    div.innerHTML = `<div>${escapeHtml(r.comment.body)}</div><div class="sr-note">${escapeHtml(r.notePath)} · ${r.comment.status}</div>`;
    div.onclick = async () => {
      if (r.notePath === adapter.notePath) {
        state.selectedCommentId = r.comment.id;
        renderComments();
        return;
      }
      if (!adapter.hasCachedNote(r.notePath)) {
        alert(`"${r.notePath}" is not open in this demo (only notes opened via the file picker are available).`);
        return;
      }
      await adapter.loadNote(r.notePath);
      state.selectedCommentId = r.comment.id;
      render();
      refreshSearchResults();
    };
    searchResults.appendChild(div);
  }
}

async function setStatus(id: string, status: Comment['status']) {
  await adapter.setStatus(id, status);
  render();
  refreshSearchResults();
}

async function applyComment(id: string) {
  const result = await adapter.applyComment(id);
  if (result && !result.applied) {
    alert(`Original text not found in note: "${result.original}"`);
  }
  render();
  refreshSearchResults();
}

async function applyAllPending() {
  const pending = adapter.pendingWithEdits();
  if (pending.length === 0) return;
  const ok = confirm(`Apply ${pending.length} pending suggested edit${pending.length === 1 ? '' : 's'}?`);
  if (!ok) return;
  const session = await adapter.applyAllPending();
  if (session && session.applied.length === 0) {
    alert('None of the pending edits matched the note text.');
  }
  render();
  refreshSearchResults();
}

async function undoLast() {
  await adapter.undoLast();
  render();
  refreshSearchResults();
}

async function addCommentFromForm() {
  if (!adapter.notePath) return;
  const body = newBody.value.trim();
  if (!body) return;
  const original = newOriginal.value;
  const replacement = newReplacement.value;
  const suggestedEdit = original ? { original, replacement } : undefined;
  const comment = await adapter.addComment(body, suggestedEdit);
  newBody.value = '';
  newOriginal.value = '';
  newReplacement.value = '';
  state.selectedCommentId = comment.id;
  render();
  refreshSearchResults();
}

function exportClean() {
  if (!adapter.notePath) return;
  const clean = adapter.exportClean({ applyPending: false });
  const blob = new Blob([clean], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = adapter.notePath.replace(/\.md$/i, '') + '.clean.md';
  a.click();
  URL.revokeObjectURL(url);
}

function applyFirstPending() {
  const pending = adapter.pendingWithEdits();
  if (pending[0]) applyComment(pending[0].id);
}

function toggleShortcuts(force?: boolean) {
  const show = force ?? shortcutsOverlay.hidden;
  shortcutsOverlay.hidden = !show;
}

// ---------- events ----------
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  const text = await file.text();
  await adapter.openNote(file.name, text);
  state.selectedCommentId = null;
  render();
  refreshSearchResults();
});

editor.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const s = editor.selectionStart;
    const en = editor.selectionEnd;
    adapter.markdown = adapter.markdown.slice(0, s) + '  ' + adapter.markdown.slice(en);
    editor.selectionStart = editor.selectionEnd = s + 2;
    editor.value = adapter.markdown;
  }
});

editor.addEventListener('mouseup', () => {
  const sel = editor.value.slice(editor.selectionStart, editor.selectionEnd);
  if (sel) newOriginal.value = sel;
});

editor.addEventListener('input', () => {
  adapter.markdown = editor.value;
});

commentForm.addEventListener('submit', (e) => {
  e.preventDefault();
  addCommentFromForm();
});

searchInput.addEventListener('input', () => { renderComments(); refreshSearchResults(); });
statusFilter.addEventListener('change', () => { renderComments(); refreshSearchResults(); });
exportBtn.addEventListener('click', exportClean);
applyBtn.addEventListener('click', applyFirstPending);
applyAllBtn.addEventListener('click', applyAllPending);
undoBtn.addEventListener('click', undoLast);
shortcutsBtn.addEventListener('click', () => toggleShortcuts(true));
shortcutsClose.addEventListener('click', () => toggleShortcuts(false));
shortcutsOverlay.addEventListener('click', (e) => { if (e.target === shortcutsOverlay) toggleShortcuts(false); });

// ---------- keyboard shortcuts ----------
const isEditable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;
  // Escape closes overlay
  if (e.key === 'Escape' && !shortcutsOverlay.hidden) { toggleShortcuts(false); return; }
  // ? opens shortcuts (when not typing)
  if (e.key === '?' && !mod && !isEditable(e.target)) { e.preventDefault(); toggleShortcuts(); return; }
  if (!mod) return;
  if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); applyAllPending(); return; }
  if (e.key === 'Enter') { e.preventDefault(); addCommentFromForm(); return; }
  if (e.key.toLowerCase() === 'a' && e.shiftKey) { e.preventDefault(); applyFirstPending(); return; }
  if (e.key.toLowerCase() === 'z') { e.preventDefault(); undoLast(); return; }
});

render();
