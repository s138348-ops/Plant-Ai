# Oman Project Feasibility Calculator

> Team project. The platform was started by a teammate and is developed further by the team. This version applies the *Mizan* identity (cool teal-and-mist palette, all-sans type, rounded instrument panels, and a map-of-Oman location hero), expands the source register to 122 cited references, and adds `docs/AUDIT-2026-12.md` (independent audit) and `docs/REQUIREMENTS.md` (requirement coverage). Original source: https://github.com/omarruqaishi17-debug/oman-feasibility-platform


AI-assisted techno-economic feasibility and preliminary plant design for manufacturing and commercial projects in Oman (Sohar, Duqm, Salalah, Muscat, free zones and industrial estates).

SQU CHPE5412 Plant & Process Design – semester project, Fall 2026.

> **Preliminary decision support only.** Results are screening-level estimates (AACE Class 4–5 accuracy, roughly −30 % / +50 %). They are not certified engineering designs, investment advice or tax opinions. Tariffs, incentives and tax rules must be confirmed with the relevant authority (OPAZ, SEZAD, APSR, Nama, Tax Authority) before any commitment.

## What it does

1. **Step 1:** the customer types a one-line business idea. Capacity, location and budget are optional ("let AI recommend").
   **Step 2:** a structured project form, pre-filled from cited sources, with plain-language help on every field: product & market, capacity and operating days/shifts, location, workforce (roles, Omani/expat, salaries, Omanisation, minimum-wage check), raw materials & utilities, investment, financing, discount rate and tax incentives. A live result panel recalculates as values change.
   **Step 3:** the dashboard opens with the verdict and a plain-language reading of the result (how much money, is it profitable, is it worth it, when is the money back, how risky, how reliable).
2. The idea is classified into one of 20 engineered archetypes (now including LNG, onshore oil production, sulphuric acid, sulphur 80% WDG fungicide, dairy, poultry and flour milling), or a new product is built from the closest one – offline with your own figures (*Define my own product*) or by Claude (marked *AI-generated*).
3. Every other input is filled from the **cited Omani database** (180 datapoints, 110 sources, 14 locations, 46 world commodity prices incl. ammonia and polypropylene), including investor facts: wages, work-permit fees, Omanisation, personal income tax, excise, foreign ownership and company setup costs, and engineering references. Each value carries a provenance badge: *Official, Market, Reference, Estimate, AI, Customer*.
4. A **deterministic engine** (pure TypeScript, no AI in the numbers) computes CAPEX, OPEX, revenue, Oman tax (CIT, VAT, customs, free-zone holidays, loss carry-forward), financing, 25-year cash flows and all KPIs: TCI, fixed/variable OPEX, net profit, unit cost, MSP, NPV, IRR, ROI, simple and discounted payback, break-even capacity, DSCR.
5. Sensitivity (tornado, spider), scenarios (optimistic / realistic / pessimistic + custom + AI-suggested), Monte Carlo, a risk matrix and a 5-class feasibility verdict with the criteria shown.
6. Engineering pages: mass/energy balance, editable process flow diagram (export SVG / PNG / PDF / draw.io), plant layout and land area, renewable-energy option, location comparison with a map.
7. Reports: PDF, Word, and an Excel workbook with **live formulas** (independently recalculated, see `docs/VALIDATION.md`), plus JSON project files.

8. **Assistant on every page** (bottom-right): answers questions about the project, Omani rules and the economics terms, citing the cited database; with the server running it also searches the web, restricted to trusted Omani government, regulator, zone, utility and newspaper sites plus PwC/Deloitte/EY/KPMG, World Bank, IMF, IEA and IRENA. Without AI it still answers from the database.
9. **For process engineers:** Peters, Timmerhaus & West total-product-cost sheet with textbook-range checks, Lang-factor cross-check of the factorial estimate, Turton (Alkhayat–Gerrard) operator correlation, and import of Aspen HYSYS / Aspen Plus stream and utility results to replace the screening balances.

21 pages (including a Guide & glossary) · English and Arabic (RTL) · light and dark themes · works on a phone.

## Public website

**https://s138348-ops.github.io/Plant-Design-Project/** – built and deployed from `main` by `.github/workflows/pages.yml` (the workflow publishes `dist/` to the `gh-pages` branch, which GitHub Pages serves). It runs fully in the visitor's browser: every calculation, page and report works, and projects are saved in that browser. AI features (classification by Claude, assistant web search) need the Node server or the claude.ai Artifact viewer, so on the public site they use the deterministic offline fallbacks.

**Turning AI on for the public site.** Deploy `server/` on Render's free plan with the included `render.yaml` blueprint and a free Google AI Studio key in `GEMINI_API_KEY` (or a paid `ANTHROPIC_API_KEY` with `OFP_PROVIDER=claude`), then set the repository variable `OFP_API_BASE` to the server URL and re-run the Pages workflow. The server only answers the origins in `OFP_ALLOWED_ORIGINS`, rate-limits each visitor, caps total AI calls per day (`OFP_DAILY_LIMIT`) and never offers saved projects cross-origin; the key never reaches the browser.

## Run it

Requires Node 22+.

```bash
npm install
npm run dev          # http://localhost:5173 – front end only, AI in offline mode
npm test             # 262 tests: textbook finance benchmarks, Oman tax rules (incl. 55% petroleum), 20 archetypes, 7 course cases, 13 real-plant validation cases, Excel export, cross-checks
npm run build        # type-check + production build to dist/
```

### With AI (optional server)

The browser never sees an API key. AI calls go through `server/index.mjs`, which also serves `dist/` and stores projects as JSON files.

```bash
ant auth login       # or: export ANTHROPIC_API_KEY=...
npm run build && npm run server   # http://localhost:8787
```

`/api/health` reports whether AI and live research are available. The server checks credentials at start-up and falls back to offline mode if none are found. Environment variables: `GEMINI_API_KEY` (free Google Gemini provider; `OFP_GEMINI_MODEL`, default `gemini-3.8-flash`; `OFP_GEMINI_SEARCH_MODEL` for Google Search grounding, default `gemini-2.5-flash`), `OFP_PROVIDER` (`gemini`|`claude`), `PORT` (8787), `OFP_MODEL` (default `claude-opus-5-5`, with server-side model fallbacks enabled), `OFP_DATA_DIR`, `OFP_AI=off`.

Without credentials every feature still works: classification uses a keyword classifier, narratives are generated deterministically from the results, and AI-only features (live web research, chat assistant) say they are unavailable.

### As a single file / claude.ai Artifact

```bash
npm run build:single   # dist-single/index.html (~3.3 MB, everything inlined)
```

Opened in the claude.ai Artifact viewer, the page uses the viewer's built-in Claude access (`sample`) for AI, its database for saved projects and its download capability for reports. The viewer has no internet access, so live web research is only available through the server.

## What needs credentials, subscriptions or professional verification

| Item | Needs |
|---|---|
| AI classification, assumption review, scenarios, assistant, narrative | Claude access: Artifact viewer, or server with `ant auth login` / API key (paid API usage) |
| Live web research and the assistant's internet search | Server with credentials (Claude web-search tool, restricted to trusted domains) |
| Weekly source-link check | GitHub Actions on the repository (`.github/workflows/source-check.yml`) |
| Hosting for other users | Deploying `server/` + `dist/` to any Node host |
| Tariffs, incentives, tax treatment | Confirmation with OPAZ / SEZAD / APSR / Nama / Tax Authority |
| CAPEX/OPEX beyond Class 4–5 | Vendor quotations and a licensed engineering contractor |

## Updating the data

Data lives in `src/data/*.json` (versioned; `dbVersion`). On the **Database** page a user can add a new version of any datapoint with its source; older versions are kept and projects record which DB version they used. `npm run data:check` probes every source URL and lists stale datapoints; it never changes a value automatically. A change in a tariff or tax rule must be reviewed by a person.

## Documentation

- `docs/ARCHITECTURE.md` – structure, engine, AI safety design
- `docs/VALIDATION.md` – benchmark tests, Excel verification, industry case-study comparison, the 7 course cases
- `docs/DATA.md` – data classes, sources, known conflicts
- `docs/TRACEABILITY.md` – course brief and master-prompt requirements → where they are implemented
- `docs/DECISIONS.md` – design decisions and limitations
