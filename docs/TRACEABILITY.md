# Requirements traceability

Course brief: CHPE5412 semester project. Master prompt: the project's development specification. ✓ = implemented and tested or checked in the browser. ◐ = partial (see note).

## Course brief

| Requirement | Where | Status |
|---|---|---|
| Project specification input | Home page; Advanced inputs (AdvancedInputs.tsx) | ✓ |
| CAPEX | Capex page; `engine/model.ts` factorial estimate | ✓ |
| OPEX: fixed and variable | Opex page | ✓ |
| Location data: land, power, water, gas, incentives | `data/locations.json` + datapoints; Locations page | ✓ |
| Tax: CIT, VAT recoverable and non-recoverable, customs, free-zone exemptions | Tax page; `computeTax`; tests in `finance.test.ts` | ✓ |
| Revenue, financing, cash flows | Financial page (P&L, cash flow, debt schedule, equations) | ✓ |
| Sensitivity and scenarios (optimistic / realistic / pessimistic) | Sensitivity page | ✓ |
| Location comparison | Locations page (weights, map, ranking) | ✓ |
| AI assistance: data, scenarios, interpretation | Assistant, Recommendations, AI review, AI scenarios, research box | ✓ |
| Downloadable report | Reports page: PDF, Word, Excel, JSON | ✓ |
| KPIs: TCI, fixed/variable OPEX, revenue, net profit, unit cost, MSP, NPV, IRR, ROI, simple and discounted payback, break-even capacity | Dashboard, Financial | ✓ |
| Annual and cumulative cash-flow charts | Dashboard, Financial, reports | ✓ |
| Credible cited Oman data, updateable, no fabrication | `docs/DATA.md`; Database and Sources pages | ✓ |
| Validation with 2+ industry case studies | `docs/VALIDATION.md` §3 (3 cases) | ✓ |
| Independent verification | Excel/LibreOffice cross-check; textbook benchmarks | ✓ |
| Tool, source code, database, instructions | Repository; README | ✓ |
| Presentation (≤ 15 slides), report (≤ 5 pages incl. ethics statement) | Not started; separate deliverables | ◐ |

## Master prompt

| Requirement | Where | Status |
|---|---|---|
| Minimal input (idea mandatory; capacity, location, budget optional with "let AI recommend") | Home | ✓ |
| Advanced overrides; AI values separated from customer values | Advanced inputs; `spec.overrides` with `by` | ✓ |
| Provenance on every value, 6 classes | `ProvBadge`; builder provenance | ✓ |
| New categories not in the catalogue | `buildCustomTemplate` (AI mode) | ✓ |
| Market analysis | Market page | ✓ |
| Chemical engineering (mass and energy balance, utilities, equipment) | Technical page | ✓ |
| Editable PFD; export SVG / PNG / PDF / draw.io | PFD page (React Flow) | ✓ |
| Plant layout and area | Layout page (draggable, SVG export) | ✓ |
| Location intelligence with map | Locations page, `OmanMap` | ✓ |
| Renewable energy | Renewable page ("use as PPA price") | ✓ |
| Deterministic engine that shows its equations | `engine/`; Calc / Eq blocks on each page | ✓ |
| Oman tax rules engine | `computeTax`, Tax page | ✓ |
| Tornado, spider, Monte Carlo, risk matrix | Sensitivity page | ✓ |
| Quantified AI recommendations | Recommendations (NPV impact of each, Apply) | ✓ |
| 5-class feasibility classification | `decide()`; Dashboard decision card | ✓ |
| 20 pages | `nav.ts` NAV (21 pages) | ✓ |
| Light and dark themes; EN/AR with RTL; OMR; mobile | Topbar; `i18n.ts`; phone check at 400 px | ✓ (Arabic covers navigation and main labels, not every paragraph) |
| Save, duplicate, compare projects | Saved page | ✓ |
| PDF / Word / Excel with real formulas | `reports/` | ✓ |
| 7 test cases | `tests/cases.test.ts` | ✓ |
| Live web research with source checks | `/api/research` (server mode) | ✓ needs credentials |
| Automatic data updates | Weekly link and staleness check only; values change only through human review | ◐ by design |
| Prompt-injection protection | Research prompt, JSON validation, URL verification, clamping | ✓ |
| No keys in the frontend | Server-side only | ✓ |
| Decisions and limitations recorded | `docs/DECISIONS.md` | ✓ |

## Improvement round (4 Dec 2026, from user feedback)

| Request | Where | Status |
|---|---|---|
| More specific first page: product, capacity, employees, salaries, guideline parameters | Home step 2 (`ProjectSetup.tsx`): 7 sections, ~40 fields | ✓ |
| Easier and friendlier, so anyone can judge an idea | 3-step flow, plain-language help per field, live result panel, "What this means for your idea" (`insight.ts → plainReading`), Guide & glossary page | ✓ |
| Chatbot connected to the internet and trusted Omani sources | `ChatWidget.tsx` on every page; `search_oman_database` + `search_trusted_web` (server `allowed_domains` list) | ✓ internet needs the server |
| Process-engineering / plant-simulation touches | P&T total product cost with range checks, Lang check, Turton operator correlation, Aspen HYSYS/Plus import (`SimulationLink.tsx`) | ✓ |
| Economics correct and from trusted Omani sources | Re-audit: Omani salary increment (MR 317/2025), NCSI wage data, gas price (IGC–OMIFCO 2026), CAPM cost of equity (Damodaran 2026); Excel cross-check re-run (3e-14) | ✓ |
