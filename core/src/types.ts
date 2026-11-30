import { z } from 'zod';

/** A suggested replacement for a selected text range. */
export const SuggestedEditSchema = z.object({
  /** The exact text that was selected when the comment was created. */
  original: z.string().min(1),
  /** The replacement text proposed by the reviewer. */
  replacement: z.string(),
});
export type SuggestedEdit = z.infer<typeof SuggestedEditSchema>;

export const CommentStatusSchema = z.enum(['pending', 'applied', 'resolved', 'dismissed']);
export type CommentStatus = z.infer<typeof CommentStatusSchema>;

export const CommentSchema = z.object({
  /** Unique id (uuid). */
  id: z.string().min(1),
  /** ISO 8601 timestamp of creation. */
  createdAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
  /** ISO 8601 timestamp of last update. */
  updatedAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
  /** Free-text review note. */
  body: z.string(),
  /** Optional suggested edit attached to the comment. */
  suggestedEdit: SuggestedEditSchema.optional(),
  /** Current lifecycle status. */
  status: CommentStatusSchema.default('pending'),
  /** Optional reply thread (free-text messages). */
  replies: z
    .array(
      z.object({
        id: z.string().min(1),
        author: z.string().default('reviewer'),
        body: z.string().min(1),
        createdAt: z.string(),
      })
    )
    .default([]),
});
export type Comment = z.infer<typeof CommentSchema>;

export const SidecarSchema = z.object({
  /** Schema version for forward compatibility. */
  version: z.literal(1).default(1),
  /** Vault-relative path of the note this sidecar belongs to. */
  notePath: z.string().min(1),
  /** Comments attached to the note. */
  comments: z.array(CommentSchema).default([]),
});
export type Sidecar = z.infer<typeof SidecarSchema>;

export function createSidecar(notePath: string): Sidecar {
  return { version: 1, notePath, comments: [] };
}

export function parseSidecar(raw: unknown): Sidecar {
  return SidecarSchema.parse(raw);
}

export function safeParseSidecar(raw: unknown) {
  return SidecarSchema.safeParse(raw);
}
