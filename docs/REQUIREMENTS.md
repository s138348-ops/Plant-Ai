# Requirement coverage — CHPE5412 Semester Project

Maps every requirement in the brief to where it is implemented. Calculations live in `src/engine/`,
cited Omani data in `src/data/`, pages in `src/pages/`.

## 2. Minimum functional requirements
| Requirement | Where | Status |
|---|---|---|
| Project specification (product, capacity, location, operating hours, utilisation, lifetime) | Home / ProjectSetup; `ModelInputs` | ✓ |
| CAPEX (equipment, installation, construction, infrastructure, contingency, working capital) | `model.ts capexBreakdown`; Capex page | ✓ |
| OPEX (raw materials, utilities, manpower, maintenance, logistics, fixed & variable) | `model.ts opexBreakdown`; Opex page | ✓ |
| Location-specific (land rent, electricity/water tariffs, gas price, infrastructure, incentives) | `data/locations.json`, `datapoints.json`; Locations page | ✓ |
| Taxation & regulations (CIT, VAT, customs, exemptions, free-zone incentives) | `model.ts computeTax`; Tax page | ✓ |
| Revenue estimation (volume, selling price, by-product revenue) | `model.ts runCore`; `byproducts.ts` | ✓ |
| Project financing (equity, debt, interest, discount rate, period) | `finance.ts loanSchedule`, `wacc`; Financial page | ✓ |
| Economic analysis (annual cash flows, profitability, indicators) | `model.ts`; Dashboard / Financial | ✓ |
| Sensitivity analysis | `analysis.ts tornado`, Monte Carlo; Sensitivity page | ✓ |
| Scenario analysis (optimistic / realistic / pessimistic) | `analysis.ts SCENARIOS`; Sensitivity page | ✓ |
| Location comparison | `engineering.ts`; Locations page | ✓ |
| AI integration (assistance, scenario generation, interpretation, decision support) | `ai/`, Assistant & Recommendations pages | ✓ |
| Automated reporting (downloadable report) | `reports/` (PDF, Word, Excel, JSON); Reports page | ✓ |
| Credible sources with references + future updates | `data/sources.json` (122 refs), Sources page, `dbVersion` | ✓ |

## 3. Required economic performance indicators
TCI, annual fixed & variable operating cost, annual revenue & net profit, unit production cost, MSP,
NPV, IRR, ROI, simple & discounted payback, break-even capacity, annual & cumulative cash flows —
all computed in `model.ts` (`Kpis`) and shown on the Dashboard and Financial pages with charts.

## 4. Expected outcomes
- Functional interactive tool ✓ · validated framework (`tests/`, 262 tests) ✓
- Updateable Oman database ✓ (`dbVersion`, Sources page) · visualisation ✓
- Location comparison + recommendations ✓ · downloadable reports ✓
- Validation via ≥2 industries with independent checks ✓ (13 cases, `validation.ts`, Excel cross-check)
- Risks / uncertainties / limitations identified ✓ (model warnings, `docs/VALIDATION.md`, `docs/AUDIT-2026-12.md`)
- No double-counting of VAT / customs / depreciation / financing ✓ (see `model.ts` header)

## Open accuracy items
See `docs/AUDIT-2026-12.md` for the independent audit and the calculation items left for the team to decide.
