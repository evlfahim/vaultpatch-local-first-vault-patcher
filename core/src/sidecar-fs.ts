import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Sidecar } from './types.js';
import { sidecarPathFor, parseSidecarYaml, serializeSidecar, SidecarStore } from './sidecar.js';

/** Filesystem-backed sidecar store rooted at a vault directory. */
export class FsSidecarStore implements SidecarStore {
  constructor(private rootDir: string) {}

  private fileFor(notePath: string): string {
    const rel = sidecarPathFor(notePath);
    const abs = path.resolve(this.rootDir, rel);
    if (!abs.startsWith(path.resolve(this.rootDir))) {
      throw new Error(`Sidecar path escapes vault root: ${notePath}`);
    }
    return abs;
  }

  async read(notePath: string): Promise<Sidecar> {
    const file = this.fileFor(notePath);
    let text: string;
    try {
      text = await fs.readFile(file, 'utf8');
    } catch (err: any) {
      if (err?.code === 'ENOENT') return { version: 1, notePath, comments: [] };
      throw err;
    }
    const sidecar = parseSidecarYaml(text);
    if (sidecar.notePath !== notePath) {
      // Tolerate mismatched notePath by trusting the file location.
      return { ...sidecar, notePath };
    }
    return sidecar;
  }

  async write(sidecar: Sidecar): Promise<void> {
    const file = this.fileFor(sidecar.notePath);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, serializeSidecar(sidecar), 'utf8');
  }

  async delete(notePath: string): Promise<void> {
    try {
      await fs.unlink(this.fileFor(notePath));
    } catch (err: any) {
      if (err?.code !== 'ENOENT') throw err;
    }
  }

  async list(): Promise<Sidecar[]> {
    const out: Sidecar[] = [];
    const walk = async (dir: string) => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const e of entries) {
        const abs = path.join(dir, e.name);
        if (e.isDirectory()) {
          await walk(abs);
        } else if (e.name.endsWith('.vaultpatch.yaml')) {
          const rel = path.relative(this.rootDir, abs).replace(/\.vaultpatch\.yaml$/, '').split(path.sep).join('/');
          out.push(await this.read(rel));
        }
      }
    };
    try {
      await walk(this.rootDir);
    } catch (err: any) {
      if (err?.code === 'ENOENT') return [];
      throw err;
    }
    return out;
  }
}
