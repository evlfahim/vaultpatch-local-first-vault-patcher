import './styles.css';
import {
  MemorySidecarStore,
  createSidecar,
  applyEdit,
  undoEdit,
  renderDiff,
  type Comment,
  type Sidecar,
  type EditResult,
} from '@vaultpatch/core';

const store = new MemorySidecarStore();

interface AppState {
  notePath: string;
  markdown: string;
  sidecar: Sidecar;
  selectedCommentId: string | null;
  lastEdit: EditResult | null;
}

const state: AppState = {
  notePath: '',
  markdown: '',
  sidecar: createSidecar(''),
  selectedCommentId: null,
  lastEdit: null,
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fileInput = $<HTMLInputElement>('file-input');
const currentFile = $('current-file');
const editor = $<HTMLTextAreaElement>('editor');
const applyBtn = $<HTMLButtonElement>('apply-btn');
const undoBtn = $<HTMLButtonElement>('undo-btn');
const diffPreview = $('diff-preview');
const commentForm = $<HTMLFormElement>('comment-form');
const newBody = $<HTMLTextAreaElement>('new-body');
const newOriginal = $<HTMLInputElement>('new-original');
const newReplacement = $<HTMLInputElement>('new-replacement');
const commentList = $('comment-list');

function uid(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

async function persist() {
  if (!state.notePath) return;
  state.sidecar.notePath = state.notePath;
  await store.write(state.sidecar);
}

function render() {
  currentFile.textContent = state.notePath || 'No note open';
  editor.value = state.markdown;
  editor.disabled = !state.notePath;
  applyBtn.disabled = !state.notePath || !state.sidecar.comments.some((c) => c.status === 'pending' && c.suggestedEdit);
  undoBtn.disabled = !state.lastEdit;
  renderDiffPreview();
  renderComments();
}

function renderDiffPreview() {
  if (!state.lastEdit) {
    diffPreview.hidden = true;
    diffPreview.innerHTML = '';
    return;
  }
  diffPreview.hidden = false;
  diffPreview.innerHTML = state.lastEdit.diff
    .map((l) => `<div class="diff-line ${l.type}">${escapeHtml((l.type === 'add' ? '+' : l.type === 'del' ? '-' : ' ') + l.line)}</div>`)
    .join('');
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderComments() {
  const comments = state.sidecar.comments;
  if (comments.length === 0) {
    commentList.innerHTML = '<li class="empty">No comments yet. Select text, add a comment, and apply suggested edits.</li>';
    return;
  }
  commentList.innerHTML = '';
  for (const c of comments) {
    const li = document.createElement('li');
    li.className = 'comment-item';
    if (c.id === state.selectedCommentId) li.style.outline = '1px solid var(--accent)';
    const suggested = c.suggestedEdit
      ? `<div class="suggested"><span class="orig">− ${escapeHtml(c.suggestedEdit.original)}</span><br><span class="repl">+ ${escapeHtml(c.suggestedEdit.replacement)}</span></div>`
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

async function setStatus(id: string, status: Comment['status']) {
  const c = state.sidecar.comments.find((x) => x.id === id);
  if (!c) return;
  c.status = status;
  c.updatedAt = now();
  await persist();
  render();
}

async function applyComment(id: string) {
  const c = state.sidecar.comments.find((x) => x.id === id);
  if (!c || !c.suggestedEdit || c.status !== 'pending') return;
  const result = applyEdit(state.markdown, c.suggestedEdit, c.id);
  if (!result.applied) {
    alert(`Original text not found in note: "${c.suggestedEdit.original}"`);
    return;
  }
  state.markdown = result.after;
  state.lastEdit = result;
  c.status = 'applied';
  c.updatedAt = now();
  await persist();
  render();
}

function undoLast() {
  if (!state.lastEdit) return;
  state.markdown = undoEdit(state.lastEdit);
  const c = state.sidecar.comments.find((x) => x.id === state.lastEdit!.commentId);
  if (c) {
    c.status = 'pending';
    c.updatedAt = now();
  }
  state.lastEdit = null;
  persist();
  render();
}

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  const text = await file.text();
  state.notePath = file.name;
  state.markdown = text;
  state.sidecar = await store.read(file.name);
  state.sidecar.notePath = file.name;
  state.selectedCommentId = null;
  state.lastEdit = null;
  render();
});

editor.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const s = editor.selectionStart;
    const en = editor.selectionEnd;
    state.markdown = state.markdown.slice(0, s) + '  ' + state.markdown.slice(en);
    editor.selectionStart = editor.selectionEnd = s + 2;
    editor.value = state.markdown;
  }
});

editor.addEventListener('mouseup', () => {
  const sel = editor.value.slice(editor.selectionStart, editor.selectionEnd);
  if (sel) newOriginal.value = sel;
});

editor.addEventListener('input', () => {
  state.markdown = editor.value;
});

commentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.notePath) return;
  const body = newBody.value.trim();
  if (!body) return;
  const original = newOriginal.value;
  const replacement = newReplacement.value;
  const comment: Comment = {
    id: uid(),
    createdAt: now(),
    updatedAt: now(),
    body,
    status: 'pending',
    replies: [],
  };
  if (original) {
    comment.suggestedEdit = { original, replacement };
  }
  state.sidecar.comments.push(comment);
  await persist();
  newBody.value = '';
  newOriginal.value = '';
  newReplacement.value = '';
  state.selectedCommentId = comment.id;
  render();
});

applyBtn.addEventListener('click', () => {
  const pending = state.sidecar.comments.find((c) => c.status === 'pending' && c.suggestedEdit);
  if (pending) applyComment(pending.id);
});

undoBtn.addEventListener('click', undoLast);

render();
