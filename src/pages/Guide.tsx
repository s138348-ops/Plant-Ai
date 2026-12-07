import { GLOSSARY } from '../engine/insight';
import { useApp } from '../state';
import { Note, PageHead, Panel } from '../ui/components';

const STEPS: { title: string; text: string }[] = [
  { title: '1 · Describe the idea', text: 'A single sentence will do — “HDPE pipe factory in Sohar” is plenty. The tool identifies the industry and puts together a first complete design on its own: capacity, process, equipment, staffing, raw materials, utilities and a fitting Omani location.' },
  { title: '2 · Check and complete the data', text: 'Every field on the Home page arrives pre-filled, each one tagged with where its value came from. Overwrite anything you have better information on — capacity, staffing and salaries, a supplier quotation, your selling price, loan terms. Anything you change is then marked “Customer”.' },
  { title: '3 · Read the verdict', text: 'The Executive dashboard settles on one of five verdicts, from highly feasible down to not feasible, and explains why in plain language alongside the key figures — investment, profit, NPV, IRR, payback, break-even and risk.' },
  { title: '4 · Understand the risk', text: 'Sensitivity & risk ranks which inputs move the result most (a tornado chart), walks through optimistic and pessimistic cases, and estimates the odds of turning a profit with a Monte Carlo run.' },
  { title: '5 · Improve the project', text: 'AI recommendations put a number on changes worth considering — a different location, a different capacity, an incentive — each expressed in OMR of NPV gained. One click applies a suggestion and reruns the whole study.' },
  { title: '6 · Download the study', text: 'Report generation turns the study into a PDF, a Word document and an Excel workbook built with live formulas, so the whole cash flow — and every figure in it — can be checked independently.' },
];

const METHOD: { title: string; text: string }[] = [
  { title: 'Capital cost', text: 'Built up from the delivered equipment cost E using the factorial (ratio) method and Peters, Timmerhaus & West factors; equipment is scaled by capacity with the six-tenths-rule family of exponents, and the total is cross-checked against Lang factors. This lands at AACE Class 4–5 accuracy (−30% / +50%).' },
  { title: 'Operating cost', text: 'Variable cost per unit comes from the material and energy balance priced at Omani tariffs; fixed cost comes from staffing, maintenance and insurance set as a percentage of FCI, plus rent and overheads. Results are laid out in the Peters et al. total-product-cost format and checked against typical ranges.' },
  { title: 'Cash flow & tax', text: 'Cash flow is built year by year in nominal terms: revenue, less OPEX, less Omani corporate tax (15%, or 3% for qualifying small companies, with zone holidays, a 5-year loss carry-forward and tax depreciation applied), less CAPEX and working capital, plus salvage value at the end. VAT and customs duty follow Omani rules throughout.' },
  { title: 'Profitability', text: 'The study reports NPV at the WACC (or whatever MARR you set), IRR, ROI, simple and discounted payback, the minimum selling price at which NPV reaches zero, break-even capacity, and the DSCR lenders will want to see.' },
  { title: 'Risk', text: 'Risk is explored by moving one input at a time (tornado and spider charts), by running three named scenarios, and by a reproducible Monte Carlo simulation that samples each uncertain driver from a triangular distribution over its defensible range.' },
  { title: 'Data', text: 'Omani tariffs, taxes, wages, incentives and land rents are drawn from official sources — APSR, Nama, OPAZ, SEZAD, NCSI and the Tax Authority, the last via Deloitte/PwC/EY summaries — each dated at the point it was retrieved. Anything that is an engineering estimate rather than a cited figure is labelled as such.' },
];

export default function Guide() {
  const { go, spec } = useApp();
  return (
    <div className="page">
      <PageHead title="Guide & glossary" desc="A plain-language walkthrough of how to use the tool, how it works out its numbers, and what each economic term means." />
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
      <Panel title="Glossary" sub="Every term you will come across on the dashboard and in the reports">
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
      <Panel title="How the platform calculates" sub="Built on the methods taught in standard plant-design economics texts (Peters, Timmerhaus & West; Turton et al.)">
        <div className="plain">
          {METHOD.map((s) => (
            <div key={s.title} className="plain-item info">
              <h4>{s.title}</h4>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </Panel>
      <Note tone="warn">Treat this as an early, preliminary read on the idea — not a substitute for a bankable feasibility study, real vendor quotations, a licensed engineering design, or advice from the Tax Authority and your zone authority.</Note>
    </div>
  );
}
