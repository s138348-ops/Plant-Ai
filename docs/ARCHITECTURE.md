# Architecture

```
src/
  data/        cited database (JSON) + 18 engineered archetypes (templates.ts)
  engine/      deterministic model – no AI, no I/O
    builder.ts      ProjectSpec → model inputs + provenance for every input
    model.ts        CAPEX, OPEX, revenue, tax, financing, 25-year cash flow, KPIs
    finance.ts      NPV, IRR, payback, CRF, depreciation, loans
    analysis.ts     tornado, spider, scenarios, Monte Carlo (seeded), break-even
    engineering.ts  mass/energy balance, utilities, layout, location matrix, feasibility class
  ai/          client.ts (artifact / server / offline modes), agents.ts (prompts, validation, fallbacks)
  pages/       20 pages, lazy-loaded
  reports/     content.ts (one report model) → pdf.ts, docx.ts, xlsx.ts (live formulas)
  lib/         i18n (EN/AR), storage (local, artifact db, server), diagram export
server/        optional Node backend: AI proxy, web research, project storage, static files
tests/         vitest: finance benchmarks, tax rules, archetypes, 7 course cases, Excel export
scripts/       verify-excel.py, check-sources.mjs, escape-single.mjs, extract-oman.mjs
```

## Data flow

1. **Idea.** The idea is classified: by Claude in AI mode, or by the keyword classifier offline. If it fits no archetype well, Claude creates a custom archetype that inherits from the closest one. Its fields are clamped and validated, and its estimate values are relabelled as AI-class.
2. **Spec.** `newSpec()` stores the template, the location and only what the customer chose. Everything else stays a default, so later database updates flow through. User and AI overrides are stored separately in `spec.overrides`, recording who set each one and when.
3. **Inputs.** `buildInputs()` resolves each input from override → location datapoint → template default and records its provenance.
4. **Model.** `runModel()` → `analyse()` adds scenarios, tornado, Monte Carlo (seed 20261208, so results are repeatable) and the decision. It re-runs on every change; `useDeferredValue` keeps typing responsive.
5. **Display.** Pages render; reports reuse the same analysis object, so every output shows the same numbers.

## Engine conventions

- **Units and time.** Money is in OMR at base-year prices, with escalation applied explicitly. Each year is one period; construction years are negative.
- **Production.** Production is capped by both capacity × utilisation and market share.
- **Tax.**
  - 15 % CIT on taxable profit after depreciation.
  - Losses are carried forward for 5 years; expiry is tracked per year.
  - Holiday-year profits are exempt.
  - VAT is recoverable or capitalised depending on the zone and the supply.
  - Customs duty is capitalised on imported equipment unless the zone exempts it.
- **DSCR** uses CFADS = EBITDA − tax, excluding working-capital movements.
- **MSP** is the price that makes the project NPV zero (found by bisection).
- **Feasibility class** comes from NPV, IRR vs hurdle, payback, P(NPV>0), pessimistic NPV and data quality. The criteria and thresholds are shown on the dashboard.

## AI design and safety

- **AI never computes the KPIs.** It proposes inputs, scenarios and explanations. Every proposal is clamped to physical or plausible bounds:
  - assumption changes: 1/5× to 5×, and 0–1 for fractions;
  - scenario drivers: within 1.5× of the driver's normal range.
- **AI-set values are marked.** They carry the AI class with a note and can be reverted. The customer accepts each proposal explicitly with an Apply button.
- **Chat tools are limited.** The assistant reads results and runs what-if scenarios through read-only tools (`get_results`, `explain_input`, `run_scenario`, `compare_locations`, `location_facts`). A what-if never changes the project unless the user applies it.
- **Untrusted content.**
  - The research prompt tells the model to treat page and document content as data and to ignore instructions inside it.
  - The server checks output against a strict JSON shape, requires https URLs and checks each URL against the cited search results.
- **No keys in the browser.** The key stays on the server (`ant auth login` or environment variable). The server rate-limits by IP and validates project IDs.
- **Reports disclose AI use.** They include an AI-use and ethics statement, and an "include AI narrative" switch.

## Run modes

| Mode | AI | Storage | Live research |
|---|---|---|---|
| claude.ai Artifact (single file) | Viewer's Claude via `sample` | Artifact database (per user) | No (no network in the viewer) |
| Node server | Claude API with fallbacks | JSON files on the server | Yes (web search tool) |
| Static / dev, no server | Deterministic fallbacks | Browser localStorage | No |
