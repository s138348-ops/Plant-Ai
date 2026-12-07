// AI transport layer. Three modes, detected at runtime and shown to the user:
//  - 'artifact': running inside the claude.ai Artifact viewer → the `sample` capability (viewer's own
//    Claude account, no API key, no internet access for the model).
//  - 'server'  : standalone deployment with the optional Node backend and ANTHROPIC_API_KEY set →
//    /api/ai (and /api/research for live web search with citations).
//  - 'offline' : no AI available → deterministic fallbacks are used everywhere; nothing is faked.
// The economics engine never depends on AI: AI only proposes inputs (tagged 'ai') and interprets results.

import { claudeCap } from '../lib/storage';
/** Base URL of the AI server. Empty = same origin (Node server or offline). Set VITE_API_BASE at build time for the public website. */
const RAW_API = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';
const API = RAW_API ? RAW_API.replace(/\/$/, '') + '/' : '';

export type AiMode = 'artifact' | 'server' | 'offline';

export interface AiTool {
  name: string;
  description: string;
  inputSchema: { type: 'object'; properties?: Record<string, unknown>; required?: string[] };
  execute: (input: Record<string, unknown>) => unknown | Promise<unknown>;
}

export interface AskOptions {
  system?: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
  tools?: AiTool[];
  onText?: (text: string) => void;
  signal?: AbortSignal;
  tier?: 'quick' | 'default' | 'complex';
  maxTokens?: number;
}

export interface AiStatus {
  mode: AiMode;
  research: boolean;
  detail: string;
  provider?: 'claude' | 'gemini';
}

let statusPromise: Promise<AiStatus> | null = null;
let sampleFn: any = null;

export function aiStatus(): Promise<AiStatus> {
  if (!statusPromise) statusPromise = detect();
  return statusPromise;
}

async function detect(): Promise<AiStatus> {
  const s = await claudeCap('sample');
  if (s) {
    sampleFn = s;
    return { mode: 'artifact', research: false, detail: 'Claude via the Artifact viewer (your Claude account). Live web research is not available in this mode.' };
  }
  try {
    // A free hosted server sleeps when idle and needs up to a minute to wake.
    const r = await fetch(API + 'api/health', { signal: AbortSignal.timeout(RAW_API ? 75_000 : 2000) });
    if (r.ok) {
      const j = await r.json();
      if (j.ai) {
        const provider = j.provider === 'gemini' ? 'gemini' : 'claude';
        return { mode: 'server', provider, research: Boolean(j.research), detail: `${provider === 'gemini' ? 'Google Gemini (free tier)' : 'Claude API'} via the project server (${j.model}). Live web search ${j.research ? 'enabled – trusted sites only' : 'not available with this key'}.` };
      }
      return { mode: 'offline', research: false, detail: 'Works offline: the server is running without an AI connection, so the built-in database and calculation engine are used.' };
    }
  } catch {
    /* no server */
  }
  return { mode: 'offline', research: false, detail: 'Works offline: every number comes from the built-in cited Omani database and the calculation engine. Free-text AI help (writing, live web research) is only switched on when the app runs with an AI connection.' };
}

export class AiUnavailable extends Error {
  code = 'unavailable';
}

function errMsg(e: any): string {
  const code = e?.code;
  if (code === 'not_granted') return 'You declined Claude access for this page. AI features are off; the deterministic engine still works.';
  if (code === 'rate_limited') return 'Claude is rate-limited right now – try again in a minute.';
  if (code === 'cancelled') return 'Stopped.';
  return e?.message || String(e);
}

/** Ask Claude. Returns the text answer. Throws AiUnavailable in offline mode. */
export async function ask(prompt: string, o: AskOptions = {}): Promise<string> {
  const st = await aiStatus();
  if (st.mode === 'offline') throw new AiUnavailable('AI is not available in this deployment.');
  if (st.mode === 'artifact') {
    // `sample` has no page-controlled system prompt: instructions go in the first user turn.
    const turns: { role: 'user' | 'assistant'; content: string }[] = [];
    const lead = o.system ? `${o.system}\n\n---\n\n` : '';
    if (o.history?.length) {
      turns.push({ role: 'user', content: `${lead}(Conversation start)` });
      turns.push({ role: 'assistant', content: 'Understood.' });
      for (const h of o.history) turns.push(h);
      turns.push({ role: 'user', content: prompt });
    } else {
      turns.push({ role: 'user', content: lead + prompt });
    }
    try {
      const res = await sampleFn(turns.length === 1 ? turns[0].content : turns, {
        modelTier: o.tier ?? 'default',
        signal: o.signal,
        cache: o.history ? false : undefined,
        onText: o.onText ? ({ text }: { text: string }) => o.onText!(text) : undefined,
        tools: o.tools?.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, execute: (input: Record<string, unknown>) => t.execute(input) })),
      });
      return res.text;
    } catch (e: any) {
      const err = new Error(errMsg(e)) as Error & { code?: string; partial?: string };
      err.code = e?.code;
      err.partial = e?.text;
      throw err;
    }
  }
  // server mode: manual tool loop; tools execute here in the page (deterministic engine).
  const messages: any[] = [...(o.history ?? []).map((h) => ({ role: h.role, content: h.content })), { role: 'user', content: prompt }];
  const toolDefs = o.tools?.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
  let collected = '';
  for (let round = 0; round < 8; round++) {
    const r = await fetch(API + 'api/ai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ system: o.system ?? '', messages, tools: toolDefs, maxTokens: o.maxTokens ?? 8000 }),
      signal: o.signal,
    });
    if (!r.ok) throw new Error(`AI request failed (${r.status}): ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    if (j.refused) throw new Error('The request was declined by the model.');
    if (j.text) {
      collected += (collected ? '\n\n' : '') + j.text;
      o.onText?.(collected);
    }
    if (j.stop_reason !== 'tool_use') return collected;
    messages.push({ role: 'assistant', content: j.content });
    const results: any[] = [];
    for (const b of j.content as any[]) {
      if (b.type !== 'tool_use') continue;
      const tool = o.tools?.find((t) => t.name === b.name);
      try {
        const out = tool ? await tool.execute(b.input ?? {}) : `Error: unknown tool ${b.name}`;
        results.push({ type: 'tool_result', tool_use_id: b.id, content: typeof out === 'string' ? out : JSON.stringify(out) });
      } catch (e: any) {
        results.push({ type: 'tool_result', tool_use_id: b.id, content: `Error: ${e?.message ?? e}`, is_error: true });
      }
    }
    messages.push({ role: 'user', content: results });
  }
  return collected;
}

/** Ask for a JSON answer and parse it robustly. */
export async function askJson<T>(prompt: string, o: AskOptions = {}): Promise<T> {
  const st = await aiStatus();
  if (st.mode === 'artifact' && !o.tools && !o.onText) {
    try {
      return (await sampleFn.json(o.system ? `${o.system}\n\n---\n\n${prompt}` : prompt, { modelTier: o.tier ?? 'default', signal: o.signal })) as T;
    } catch (e: any) {
      if (e?.code && e.code !== 'invalid_json') throw new Error(errMsg(e));
      /* fall through to text + manual parse */
    }
  }
  const text = await ask(prompt + '\n\nReply with ONLY the JSON, no prose and no code fences.', o);
  return parseJsonLoose<T>(text);
}

export function parseJsonLoose<T>(text: string): T {
  const t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '');
  const starts = [t.indexOf('{'), t.indexOf('[')].filter((x) => x >= 0);
  const s = Math.min(...starts);
  const e = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (!Number.isFinite(s) || e < s) throw new Error('The AI response contained no JSON.');
  return JSON.parse(t.slice(s, e + 1)) as T;
}

export interface ResearchFinding {
  value: number;
  unit: string;
  original: string;
  sourceTitle: string;
  publisher: string;
  url: string;
  published: string | null;
  effective: string | null;
  location: string | null;
  classification: 'official' | 'market' | 'reference';
  confidence: 'high' | 'medium' | 'low';
  quote: string;
  urlVerified: boolean;
}
export interface ResearchResult {
  summary: string;
  findings: ResearchFinding[];
  searchedUrls: string[];
  retrieved: string;
}

/** Live web research (server mode only). */
export async function research(query: string, context: string, signal?: AbortSignal): Promise<ResearchResult> {
  const st = await aiStatus();
  if (!st.research) throw new AiUnavailable('Live web research needs the project server with Anthropic credentials (the Artifact viewer has no internet access).');
  const r = await fetch(API + 'api/research', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, context }), signal });
  if (!r.ok) throw new Error(`Research failed (${r.status})`);
  return (await r.json()) as ResearchResult;
}

export interface WebAnswer {
  answer: string;
  sources: { url: string; title: string }[];
  retrieved: string;
}

/** Question answered from a web search limited to trusted Omani and international sources (server mode only). */
export async function webAnswer(question: string, context: string, signal?: AbortSignal): Promise<WebAnswer> {
  const st = await aiStatus();
  if (!st.research) throw new AiUnavailable('Live internet search is available when the platform runs on its project server with Anthropic credentials. In this viewer the assistant answers from the cited Omani database only.');
  const r = await fetch(API + 'api/research', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: question, context, mode: 'answer' }), signal });
  if (!r.ok) throw new Error(`Search failed (${r.status})`);
  return (await r.json()) as WebAnswer;
}
