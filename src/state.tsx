import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { aiStatus, type AiStatus } from './ai/client';
import { DB_VERSION, setUserVersions, type DpVersion } from './data/db';
import { newSpec, type ProjectSpec, type ValueOverride } from './engine/builder';
import { analyse, type FullAnalysis } from './engine/engineering';
import { setLang as setI18nLang, type Lang } from './lib/i18n';
import { getPref, setPref, store, type StorageMode } from './lib/storage';
import { SHOWCASE_ID, showcaseAmmonia } from './data/showcase';

export type PageId =
  | 'home' | 'guide' | 'assistant' | 'dashboard' | 'market' | 'technical' | 'pfd' | 'layout' | 'locations' | 'renewable'
  | 'capex' | 'opex' | 'financial' | 'tax' | 'sensitivity' | 'recommendations' | 'database' | 'sources' | 'validation' | 'reports' | 'saved' | 'settings';

export type Theme = 'system' | 'light' | 'dark';

interface Ctx {
  spec: ProjectSpec | null;
  setSpec: (s: ProjectSpec | null) => void;
  update: (fn: (s: ProjectSpec) => ProjectSpec) => void;
  setOverride: (key: string, value: number, by?: 'user' | 'ai', extra?: Partial<ValueOverride>) => void;
  clearOverride: (key: string) => void;
  analysis: FullAnalysis | null;
  analysisError: string | null;
  stale: boolean;
  projects: ProjectSpec[];
  refreshProjects: () => Promise<void>;
  saveNow: () => Promise<void>;
  saved: boolean;
  deleteProject: (id: string) => Promise<void>;
  page: PageId;
  go: (p: PageId) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  ai: AiStatus | null;
  storageMode: StorageMode;
  mcRuns: number;
  setMcRuns: (n: number) => void;
  dbVersions: DpVersion[];
  setDbVersions: (v: DpVersion[]) => void;
}

const AppContext = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppContext);
  if (!c) throw new Error('AppContext missing');
  return c;
}

/** For pages that require a project: returns spec + analysis (non-null). */
export function useProject() {
  const c = useApp();
  return { ...c, spec: c.spec!, analysis: c.analysis! };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [spec, setSpecState] = useState<ProjectSpec | null>(null);
  const [projects, setProjects] = useState<ProjectSpec[]>([]);
  const [page, setPage] = useState<PageId>(() => getPref<PageId>('page', 'home'));
  const [lang, setLangState] = useState<Lang>(() => getPref<Lang>('lang', 'en'));
  const [theme, setThemeState] = useState<Theme>(() => getPref<Theme>('theme.v2', 'dark'));
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [saved, setSaved] = useState(true);
  const [mcRuns, setMcRunsState] = useState<number>(() => getPref('mcRuns', 600));
  const [dbVersions, setDbVersionsState] = useState<DpVersion[]>(() => {
    const v = getPref<DpVersion[]>('dbVersions', []);
    setUserVersions(v);
    return v;
  });
  const saveTimer = useRef<number | undefined>(undefined);

  setI18nLang(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  // In "system" mode keep whatever theme the host (e.g. the claude.ai viewer) put on <html>.
  const hostTheme = useRef<string | null>(document.documentElement.getAttribute('data-theme'));
  useEffect(() => {
    if (theme === 'system') {
      if (hostTheme.current) document.documentElement.setAttribute('data-theme', hostTheme.current);
      else document.documentElement.removeAttribute('data-theme');
    } else document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const refreshProjects = useCallback(async () => {
    const list = await store.list();
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    setProjects(list);
  }, []);

  useEffect(() => {
    aiStatus().then(setAi);
    store.ready.then(() => setStorageMode(store.mode));
    // Seed the showcase project once per browser so it is always available under Saved projects.
    store.ready
      .then(async () => {
        if (!getPref<boolean>('showcaseSeeded', false)) {
          const list = await store.list();
          if (!list.some((p) => p.id === SHOWCASE_ID)) await store.save(showcaseAmmonia());
          setPref('showcaseSeeded', true);
        }
        if (!getPref<boolean>('validationSeeded.v2', false)) {
          const list = await store.list();
          const { validationProjects } = await import('./engine/validation');
          for (const p of validationProjects()) if (!list.some((x) => x.id === p.id)) await store.save(p);
          setPref('validationSeeded.v2', true);
        }
      })
      .catch(() => {})
      .then(() => refreshProjects())
      .then(() => {
        const last = getPref<string | null>('currentProject', null);
        if (last) store.list().then((l) => setSpecState(l.find((p) => p.id === last) ?? null));
      });
  }, [refreshProjects]);

  const persist = useCallback(
    (s: ProjectSpec) => {
      setSaved(false);
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(async () => {
        await store.save(s);
        setSaved(true);
        refreshProjects();
      }, 700);
    },
    [refreshProjects],
  );

  const setSpec = useCallback(
    (s: ProjectSpec | null) => {
      setSpecState(s);
      setPref('currentProject', s?.id ?? null);
      if (s) persist(s);
    },
    [persist],
  );

  const update = useCallback(
    (fn: (s: ProjectSpec) => ProjectSpec) => {
      setSpecState((prev) => {
        if (!prev) return prev;
        const next = { ...fn(prev), updatedAt: new Date().toISOString(), dbVersion: DB_VERSION };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const setOverride = useCallback(
    (key: string, value: number, by: 'user' | 'ai' = 'user', extra: Partial<ValueOverride> = {}) =>
      update((s) => ({ ...s, overrides: { ...s.overrides, [key]: { value, by, at: new Date().toISOString(), ...extra } } })),
    [update],
  );
  const clearOverride = useCallback(
    (key: string) =>
      update((s) => {
        const o = { ...s.overrides };
        delete o[key];
        return { ...s, overrides: o };
      }),
    [update],
  );

  const saveNow = useCallback(async () => {
    if (!spec) return;
    window.clearTimeout(saveTimer.current);
    await store.save(spec);
    setSaved(true);
    await refreshProjects();
  }, [spec, refreshProjects]);

  const deleteProject = useCallback(
    async (id: string) => {
      await store.remove(id);
      if (spec?.id === id) setSpecState(null);
      await refreshProjects();
    },
    [spec, refreshProjects],
  );

  // The engine is deterministic and fast; it re-runs on every committed change. useDeferredValue keeps
  // typing responsive and lets the UI show a "recalculating" state.
  const deferred = useDeferredValue(spec);
  const dbKey = dbVersions.length;
  const { analysis, analysisError } = useMemo(() => {
    if (!deferred) return { analysis: null, analysisError: null };
    try {
      return { analysis: analyse(deferred, mcRuns), analysisError: null };
    } catch (e) {
      console.error(e);
      return { analysis: null, analysisError: (e as Error).message };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferred, mcRuns, dbKey]);

  const go = useCallback((p: PageId) => {
    setPage(p);
    setPref('page', p);
    document.querySelector('.content')?.scrollTo({ top: 0 });
  }, []);

  const value: Ctx = {
    spec,
    setSpec,
    update,
    setOverride,
    clearOverride,
    analysis,
    analysisError,
    stale: deferred !== spec,
    projects,
    refreshProjects,
    saveNow,
    saved,
    deleteProject,
    page,
    go,
    lang,
    setLang: (l) => {
      setI18nLang(l);
      setLangState(l);
      setPref('lang', l);
    },
    theme,
    setTheme: (t) => {
      setThemeState(t);
      setPref('theme.v2', t);
    },
    ai,
    storageMode,
    mcRuns,
    setMcRuns: (n) => {
      setMcRunsState(n);
      setPref('mcRuns', n);
    },
    dbVersions,
    setDbVersions: (v) => {
      setUserVersions(v);
      setDbVersionsState(v);
      setPref('dbVersions', v);
    },
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export { newSpec };
