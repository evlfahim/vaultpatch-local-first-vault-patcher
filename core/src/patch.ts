import { Comment, SuggestedEdit } from './types.js';

export interface DiffLine {
  type: 'add' | 'del' | 'context';
  line: string;
}

export interface EditResult {
  commentId: string;
  original: string;
  replacement: string;
  before: string;
  after: string;
  diff: DiffLine[];
  applied: boolean;
  /** Number of occurrences of the original text found in the note. */
  occurrences: number;
  /** Number of occurrences actually replaced. */
  replaced: number;
}

export interface PatchSession {
  notePath: string;
  original: string;
  applied: EditResult[];
  /** Current (post-apply) markdown. */
  current: string;
}

/** Simple line-based LCS diff. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split('\n');
  const b = after.split('\n');
  const n = a.length;
  const m = b.length;
  // LCS table
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: 'context', line: a[i]! });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      out.push({ type: 'del', line: a[i]! });
      i++;
    } else {
      out.push({ type: 'add', line: b[j]! });
      j++;
    }
  }
  while (i < n) out.push({ type: 'del', line: a[i++]! });
  while (j < m) out.push({ type: 'add', line: b[j++]! });
  return out;
}

export function countOccurrences(text: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = text.indexOf(needle, idx)) !== -1) {
    count++;
    idx += needle.length;
  }
  return count;
}

/** Apply a single suggested edit to markdown. Returns the result; does not throw on no-match. */
export interface ApplyEditOptions {
  /** Replace all occurrences (default true) or only the first. */
  all?: boolean;
}

function markerFor(commentId: string): string {
  return `<!-- vaultpatch:applied id="${commentId}" -->`;
}

export function applyEdit(markdown: string, edit: SuggestedEdit, commentId = '', opts: ApplyEditOptions = {}): EditResult {
  const all = opts.all !== false;
  const occurrences = countOccurrences(markdown, edit.original);
  if (occurrences === 0) {
    return {
      commentId,
      original: edit.original,
      replacement: edit.replacement,
      before: markdown,
      after: markdown,
      diff: diffLines(markdown, markdown),
      applied: false,
      occurrences: 0,
      replaced: 0,
    };
  }
  const marker = markerFor(commentId);
  let after: string;
  if (all) {
    after = markdown.split(edit.original).join(edit.replacement + marker);
  } else {
    const idx = markdown.indexOf(edit.original);
    after = markdown.slice(0, idx) + edit.replacement + marker + markdown.slice(idx + edit.original.length);
  }
  const replaced = all ? occurrences : 1;
  return {
    commentId,
    original: edit.original,
    replacement: edit.replacement,
    before: markdown,
    after,
    diff: diffLines(markdown, after),
    applied: true,
    occurrences,
    replaced,
  };
}

/** Apply all pending suggested edits (in order) to markdown. */
export function applyAll(
  markdown: string,
  comments: Comment[],
  notePath = ''
): PatchSession {
  let current = markdown;
  const applied: EditResult[] = [];
  for (const comment of comments) {
    if (comment.status !== 'pending') continue;
    if (!comment.suggestedEdit) continue;
    const result = applyEdit(current, comment.suggestedEdit, comment.id);
    if (result.applied) {
      current = result.after;
      applied.push(result);
    }
  }
  return { notePath, original: markdown, applied, current };
}

/** Undo a patch session: restore the original markdown. */
export function undoPatch(session: PatchSession): string {
  return session.original;
}

/** Undo a single edit result: restore its before-state. */
export function undoEdit(result: EditResult): string {
  return result.before;
}

/** Render a diff as a unified-ish text block. */
export function renderDiff(diff: DiffLine[]): string {
  return diff
    .map((l) => (l.type === 'add' ? `+${l.line}` : l.type === 'del' ? `-${l.line}` : ` ${l.line}`))
    .join('\n');
}
