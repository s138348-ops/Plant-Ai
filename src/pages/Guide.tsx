import { GLOSSARY } from '../engine/insight';
import { useApp } from '../state';
import { Note, PageHead, Panel } from '../ui/components';

const STEPS: { title: string; text: string }[] = [
  { title: '1 · Describe the idea', text: 'One sentence is enough (“HDPE pipe factory in Sohar”). The platform recognises the industry and builds a complete first design: capacity, process, equipment, staffing, raw materials, utilities and a suitable Omani location.' },
  { title: '2 · Check and complete the data', text: 'On the Home page every input is pre-filled and labelled with its source. Replace what you know better: your capacity, your staff and salaries, a supplier quotation, your selling price, your loan terms. Changed values are marked “Customer”.' },
  { title: '3 · Read the verdict', text: 'The Executive dashboard gives one of five verdicts (highly feasible → not feasible) with the reasons, the result in plain language, and the KPIs: investment, profit, NPV, IRR, payback, break-even and risk.' },
  { title: '4 · Understand the risk', text: 'Sensitivity & risk shows which inputs matter most (tornado), what happens in optimistic and pessimistic cases, and the probability of making money (Monte Carlo).' },
  { title: '5 · Improve the project', text: 'AI recommendations quantify changes such as another location, a different capacity or an incentive, in OMR of NPV. Apply one with a click and the whole study recalculates.' },
  { title: '6 · Download the study', text: 'Report generation produces a PDF, a Word report and an Excel workbook whose formulas recalculate the whole cash flow, so every number can be checked.' },
];

const METHOD: { title: string; text: string }[] = [
  { title: 'Capital cost', text: 'Factorial (ratio) method on delivered equipment cost E with Peters, Timmerhaus & West factors; equipment scaled with the capacity exponent (six-tenths rule family); cross-checked against Lang factors. AACE Class 4–5 accuracy (−30% / +50%).' },
  { title: 'Operating cost', text: 'Variable cost per unit from the material and energy balance × Omani tariffs; fixed cost from staffing, maintenance and insurance as % of FCI, rent and overheads. Presented in the Peters et al. total-product-cost format with typical-range checks.' },
  { title: 'Cash flow & tax', text: 'Year-by-year nominal cash flow: revenue − OPEX − Omani corporate tax (15%, 3% for small companies, zone holidays, 5-year loss carry-forward, tax depreciation), − CAPEX − working capital + salvage. VAT and customs follow Omani rules.' },
  { title: 'Profitability', text: 'NPV at WACC (or your MARR), IRR, ROI, simple and discounted payback, minimum selling price (NPV = 0), break-even capacity, DSCR for lenders.' },
  { title: 'Risk', text: 'One-at-a-time sensitivity (tornado, spider), three scenarios, and a seeded Monte Carlo simulation with triangular distributions over each driver’s defensible range.' },
  { title: 'Data', text: 'Omani tariffs, taxes, wages, incentives and land rents from official sources (APSR, Nama, OPAZ, SEZAD, NCSI, Tax Authority via Deloitte/PwC/EY summaries), each with its date. Engineering estimates are labelled as such.' },
];

export default function Guide() {
  const { go, spec } = useApp();
  return (
    <div className="page">
      <PageHead title="Guide & glossary" desc="How to use the platform, how it calculates, and what every economic term means – in plain language." />
      <Panel title="How to use it">
        <div className="plain">
          {STEPS.map((s) => (
            <div key={s.title} className="plain-item info">
              <h4>{s.title}</h4>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn primary" onClick={() => go('home')}>
            {spec ? 'Back to my project' : 'Start a project'}
          </button>
        </div>
      </Panel>
      <Panel title="Glossary" sub="The terms used on the dashboard and in the reports">
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>Term</th>
                <th>Meaning in plain language</th>
                <th>Formula</th>
              </tr>
            </thead>
            <tbody>
              {GLOSSARY.map((g) => (
                <tr key={g.term}>
                  <td>
                    <b>{g.term}</b>
                  </td>
                  <td className="small">{g.plain}</td>
                  <td className="small mono">{g.formula ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="How the platform calculates" sub="Methods follow standard plant-design economics texts (Peters, Timmerhaus & West; Turton et al.)">
        <div className="plain">
          {METHOD.map((s) => (
            <div key={s.title} className="plain-item info">
              <h4>{s.title}</h4>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </Panel>
      <Note tone="warn">This is preliminary decision support. It does not replace a bankable feasibility study, vendor quotations, a licensed engineering design or advice from the Tax Authority and the zone authority.</Note>
    </div>
  );
}
