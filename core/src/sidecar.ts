import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { Sidecar, SidecarSchema, createSidecar, parseSidecar } from './types.js';

/** Sidecar file path for a given vault-relative note path. */
export function sidecarPathFor(notePath: string): string {
  const clean = notePath.replace(/^\/+/, '');
  return `${clean}.vaultpatch.yaml`;
}

/** Parse YAML text into a validated Sidecar. Throws on invalid content. */
export function parseSidecarYaml(text: string): Sidecar {
  const trimmed = text.trim();
  if (!trimmed) return createSidecar('');
  const raw = parseYaml(trimmed);
  return parseSidecar(raw);
}

/** Serialize a Sidecar to YAML text. */
export function serializeSidecar(sidecar: Sidecar): string {
  const validated = SidecarSchema.parse(sidecar);
  return stringifyYaml(validated, { indent: 2, lineWidth: 0 });
}

/** In-memory sidecar store (browser/tests). */
export class MemorySidecarStore {
  private map = new Map<string, Sidecar>();

  async read(notePath: string): Promise<Sidecar> {
    const existing = this.map.get(notePath);
    if (existing) return structuredClone(existing);
    return createSidecar(notePath);
  }

  async write(sidecar: Sidecar): Promise<void> {
    this.map.set(sidecar.notePath, structuredClone(SidecarSchema.parse(sidecar)));
  }

  async delete(notePath: string): Promise<void> {
    this.map.delete(notePath);
  }

  async list(): Promise<Sidecar[]> {
    return [...this.map.values()].map((s) => structuredClone(s));
  }
}

export interface SidecarStore {
  read(notePath: string): Promise<Sidecar>;
  write(sidecar: Sidecar): Promise<void>;
  delete(notePath: string): Promise<void>;
  list(): Promise<Sidecar[]>;
}
