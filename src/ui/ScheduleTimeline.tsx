import { full } from '../lib/format';
import { useProject } from '../state';

type Phase = 'build' | 'grace' | 'repay' | 'free';
const LABEL: Record<Phase, string> = { build: 'Construction', grace: 'Grace (interest only)', repay: 'Loan repayment', free: 'Operation, loan repaid' };

/** Year-by-year project schedule: construction, grace, repayment and debt-free operation, with the loan cash flows
 *  taken from the same model rows that drive NPV/IRR (so it always matches the financial pages). */
export default function ScheduleTimeline() {
  const { analysis } = useProject();
  const i = analysis.result.inputs;
  const rows = analysis.result.rows;
  const hasDebt = i.debtFraction > 0;
  let bal = 0;
  const years = rows.map((r) => {
    bal = Math.max(0, bal + r.loanDraw - r.principal);
    const phase: Phase = r.phase === 'construction' ? 'build' : !hasDebt || (bal <= 1 && r.principal === 0) ? 'free' : r.principal > 0 ? 'repay' : 'grace';
    return { r, phase, bal };
  });
  // a year in which the last instalment is paid is still a repayment year
  const lastRepay = years.reduce((m, y, k) => (y.r.principal > 0 ? k : m), -1);
  const shown = years.slice(0, Math.min(years.length, Math.max(lastRepay + 2, i.constructionYears + 3)));
  const counts = years.reduce<Record<Phase, number>>((m, y) => ({ ...m, [y.phase]: m[y.phase] + 1 }), { build: 0, grace: 0, repay: 0, free: 0 });
  return (
    <div className="sched">
      <div className="sched-bar" role="img" aria-label={`Timeline: ${counts.build} years construction, ${counts.grace} grace, ${counts.repay} repayment, ${counts.free} debt-free operation`}>
        {years.map((y) => (
          <span key={y.r.year} className={`sched-cell ${y.phase}`} title={`${y.r.year}: ${LABEL[y.phase]}`} />
        ))}
      </div>
      <div className="sched-axis small muted">
        <span>{rows[0]?.year}</span>
        <span>Production starts {rows[i.constructionYears]?.year}</span>
        <span>{rows[rows.length - 1]?.year}</span>
      </div>
      <ul className="sched-legend small">
        {(Object.keys(LABEL) as Phase[]).filter((p) => counts[p] > 0).map((p) => (
          <li key={p}><span className={`sched-dot ${p}`} />{LABEL[p]} · {counts[p]} yr</li>
        ))}
      </ul>
      {hasDebt && (
        <div className="table-wrap">
          <table className="t compact">
            <thead>
              <tr><th>Year</th><th>Phase</th><th className="num">Capital spent</th><th className="num">Loan drawn</th><th className="num">Interest paid</th><th className="num">Principal repaid</th><th className="num">Loan balance</th></tr>
            </thead>
            <tbody>
              {shown.map(({ r, phase, bal: b }) => (
                <tr key={r.year}>
                  <td>{r.year}</td>
                  <td style={{ whiteSpace: 'nowrap' }}><span className={`sched-dot ${phase}`} />{LABEL[phase]}</td>
                  <td className="num">{r.capex ? full(Math.abs(r.capex)) : '–'}</td>
                  <td className="num">{r.loanDraw ? full(r.loanDraw) : '–'}</td>
                  <td className="num">{r.interest ? full(r.interest) : '–'}</td>
                  <td className="num">{r.principal ? full(r.principal) : '–'}</td>
                  <td className="num">{full(b)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="tiny muted" style={{ marginTop: 6 }}>
        All amounts OMR, nominal. {hasDebt ? 'Interest is paid every year, including during construction (drawings count from mid-year); equal instalments of principal + interest start after the grace period.' : 'No bank loan in this project (loan share 0 %), so there is no repayment period.'}
      </div>
    </div>
  );
}
