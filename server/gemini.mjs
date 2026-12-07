// Free AI provider: Google Gemini API (Google AI Studio key in GEMINI_API_KEY).
// Speaks the same request/response shape as the Claude path in index.mjs, so the web page does not
// change: Anthropic-style messages and tools in, Anthropic-style content blocks (text / tool_use) out.
// Web research uses Gemini's "Grounding with Google Search"; citations come from groundingMetadata.

const BASE = (process.env.OFP_GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
export const GEMINI_MODEL = process.env.OFP_GEMINI_MODEL || 'gemini-3.8-flash';
// Search grounding on the free tier is only offered for some models; this one is tried for research.
export const GEMINI_SEARCH_MODEL = process.env.OFP_GEMINI_SEARCH_MODEL || 'gemini-2.5-flash';

export const geminiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';

/** JSON Schema → the OpenAPI subset Gemini accepts. */
function cleanSchema(s) {
  if (!s || typeof s !== 'object') return s;
  if (Array.isArray(s)) return s.map(cleanSchema);
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (['additionalProperties', '$schema', 'default', 'examples', 'title'].includes(k)) continue;
    out[k] = k === 'properties' ? Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, cleanSchema(pv)])) : cleanSchema(v);
  }
  return out;
}

/** Anthropic-style messages → Gemini contents. */
export function toContents(messages) {
  const names = new Map();
  const contents = [];
  for (const m of messages) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : Array.isArray(m.content) ? m.content : [];
    const parts = [];
    for (const b of blocks) {
      if (b.type === 'text' && b.text) parts.push({ text: String(b.text) });
      else if (b.type === 'tool_use') {
        names.set(b.id, b.name);
        const p = { functionCall: { name: b.name, args: b.input ?? {} } };
        if (b.signature) p.thoughtSignature = b.signature;
        parts.push(p);
      } else if (b.type === 'tool_result') {
        const text = typeof b.content === 'string' ? b.content : Array.isArray(b.content) ? b.content.map((c) => c.text ?? '').join('') : JSON.stringify(b.content ?? '');
        parts.push({ functionResponse: { name: names.get(b.tool_use_id) ?? 'tool', response: { content: text, is_error: Boolean(b.is_error) } } });
      }
    }
    if (parts.length) contents.push({ role, parts });
  }
  return contents;
}

async function generate(model, body) {
  const key = geminiKey();
  const r = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j?.error?.message || `Gemini HTTP ${r.status}`;
    throw Object.assign(new Error(msg), { status: r.status === 429 ? 429 : r.status >= 500 ? 502 : r.status });
  }
  return j;
}

/** Same contract as callClaude(): returns { content, stop_reason, model }. */
export async function callGemini({ system, messages, tools, maxTokens = 8000 }) {
  const body = {
    contents: toContents(messages),
    generationConfig: { maxOutputTokens: Math.min(Number(maxTokens) || 8000, 32000) },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (tools?.length) body.tools = [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description ?? '', parameters: cleanSchema(t.input_schema ?? { type: 'object', properties: {} }) })) }];
  const j = await generate(GEMINI_MODEL, body);
  const cand = j.candidates?.[0];
  if (!cand) {
    const blocked = j.promptFeedback?.blockReason;
    return { content: [], stop_reason: blocked ? 'refusal' : 'end_turn', model: GEMINI_MODEL };
  }
  const content = [];
  let k = 0;
  for (const p of cand.content?.parts ?? []) {
    if (p.thought) continue;
    if (p.text) content.push({ type: 'text', text: p.text });
    else if (p.functionCall) content.push({ type: 'tool_use', id: `gem_${Date.now().toString(36)}_${k++}`, name: p.functionCall.name, input: p.functionCall.args ?? {}, ...(p.thoughtSignature ? { signature: p.thoughtSignature } : {}) });
  }
  const stop = content.some((b) => b.type === 'tool_use') ? 'tool_use' : cand.finishReason === 'SAFETY' ? 'refusal' : cand.finishReason === 'MAX_TOKENS' ? 'max_tokens' : 'end_turn';
  return { content, stop_reason: stop, model: j.modelVersion || GEMINI_MODEL };
}

/** Web-grounded answer. Returns { text, sources:[{url,title}], queries } or throws. */
export async function searchGemini({ system, prompt, maxTokens = 6000 }) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction: { parts: [{ text: system }] },
    tools: [{ google_search: {} }],
    generationConfig: { maxOutputTokens: maxTokens },
  };
  const j = await generate(GEMINI_SEARCH_MODEL, body);
  const cand = j.candidates?.[0];
  const text = (cand?.content?.parts ?? []).filter((p) => p.text && !p.thought).map((p) => p.text).join('');
  const gm = cand?.groundingMetadata ?? {};
  const sources = (gm.groundingChunks ?? [])
    .map((c) => c.web)
    .filter((w) => w && /^https:\/\//.test(w.uri ?? ''))
    .map((w) => ({ url: String(w.uri).slice(0, 800), title: String(w.title ?? w.domain ?? '').slice(0, 200) }));
  return { text, sources, queries: gm.webSearchQueries ?? [], grounded: sources.length > 0, model: j.modelVersion || GEMINI_SEARCH_MODEL };
}
