// Persistence adapter. In the claude.ai Artifact viewer, projects are stored in the artifact's private
// per-user database (db capability). In the standalone app, projects go to the optional backend
// (/api/projects) when it is running, otherwise to browser localStorage. Every path degrades gracefully.
import type { ProjectSpec } from '../engine/builder';

declare global {
  interface Window {
    claude?: { use: (name: string) => Promise<any> };
  }
}

export type StorageMode = 'claude-db' | 'server' | 'local';

const LS_KEY = 'ofp.projects.v1';

function lsGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function lsSet(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* storage blocked – ignore */
  }
}

export async function claudeCap(name: string): Promise<any | null> {
  try {
    if (!window.claude?.use) return null;
    return await window.claude.use(name);
  } catch {
    return null;
  }
}

class Store {
  mode: StorageMode = 'local';
  private db: any = null;
  private uid: string | null = null;
  ready: Promise<void>;
  constructor() {
    this.ready = this.init();
  }
  private async init() {
    const db = await claudeCap('db');
    const user = await claudeCap('user');
    if (db && user) {
      try {
        const id = await user.id();
        if (id) {
          this.db = db;
          this.uid = id;
          this.mode = 'claude-db';
          return;
        }
      } catch {
        /* fall through */
      }
    }
    try {
      const r = await fetch('api/health', { signal: AbortSignal.timeout(1500) });
      if (r.ok) {
        const j = await r.json();
        if (j.storage) {
          this.mode = 'server';
          return;
        }
      }
    } catch {
      /* no server */
    }
    this.mode = 'local';
  }
  private col() {
    return this.db.collection(`data/users/${this.uid}/projects`);
  }
  async list(): Promise<ProjectSpec[]> {
    await this.ready;
    if (this.mode === 'claude-db') {
      try {
        const snap = await this.col().get();
        return snap.docs.map((d: any) => JSON.parse(String(d.data()?.json ?? 'null'))).filter(Boolean);
      } catch {
        return this.localList();
      }
    }
    if (this.mode === 'server') {
      try {
        const r = await fetch('api/projects');
        if (r.ok) return await r.json();
      } catch {
        /* fall back */
      }
    }
    return this.localList();
  }
  private localList(): ProjectSpec[] {
    try {
      return JSON.parse(lsGet(LS_KEY) ?? '[]');
    } catch {
      return [];
    }
  }
  async save(p: ProjectSpec): Promise<void> {
    await this.ready;
    // Always keep a local copy as a safety net.
    const all = this.localList().filter((x) => x.id !== p.id);
    all.push(p);
    lsSet(LS_KEY, JSON.stringify(all));
    if (this.mode === 'claude-db') {
      try {
        await this.col().doc(p.id).set({ json: JSON.stringify(p), updatedAt: p.updatedAt, name: p.name });
      } catch {
        /* keep local copy */
      }
    } else if (this.mode === 'server') {
      try {
        await fetch(`api/projects/${encodeURIComponent(p.id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) });
      } catch {
        /* keep local copy */
      }
    }
  }
  async remove(id: string): Promise<void> {
    await this.ready;
    lsSet(LS_KEY, JSON.stringify(this.localList().filter((x) => x.id !== id)));
    if (this.mode === 'claude-db') {
      try {
        await this.col().doc(id).delete();
      } catch {
        /* ignore */
      }
    } else if (this.mode === 'server') {
      try {
        await fetch(`api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {
        /* ignore */
      }
    }
  }
}

export const store = new Store();

export function getPref<T>(key: string, fallback: T): T {
  try {
    const v = lsGet(`ofp.pref.${key}`);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
export function setPref(key: string, v: unknown) {
  lsSet(`ofp.pref.${key}`, JSON.stringify(v));
}

/** Offer a generated file to the viewer: Artifact downloads capability, else a browser download. */
export async function saveFile(filename: string, data: Blob): Promise<boolean> {
  const dl = await claudeCap('downloads');
  if (dl) {
    try {
      await dl.save({ filename, data });
      return true;
    } catch (e: any) {
      // The viewer only accepts common extensions; e.g. a .drawio file is offered as .drawio.txt.
      if (e?.code === 'rejected_extension') {
        try {
          await dl.save({ filename: `${filename}.txt`, data });
          return true;
        } catch {
          /* fall back to anchor */
        }
      }
      if (e?.code === 'cancelled' || e?.code === 'declined') return false;
    }
  }
  try {
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
