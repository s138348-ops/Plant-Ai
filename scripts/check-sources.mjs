// Source-register health check. For every source with an https URL it requests the page (HEAD,
// falling back to GET), records status / final URL / Last-Modified, and flags datapoints whose
// "retrieved" date is older than STALE_DAYS. It NEVER edits datapoints: a change in a tariff or tax
// rule must be reviewed by a person and entered as a new version on the Database page.
// Output: data-check-report.json (+ a Markdown summary on stdout, used by the weekly GitHub Action).
import { readFileSync, writeFileSync } from 'node:fs';

const STALE_DAYS = Number(process.env.STALE_DAYS ?? 365);
const { sources } = JSON.parse(readFileSync(new URL('../src/data/sources.json', import.meta.url)));
const { datapoints, dbVersion } = JSON.parse(readFileSync(new URL('../src/data/datapoints.json', import.meta.url)));

async function probe(url) {
  const opts = { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'feasibility-source-check/1.0' } };
  try {
    let r = await fetch(url, { ...opts, method: 'HEAD' });
    if (r.status === 405 || r.status === 403 || r.status === 501) r = await fetch(url, { ...opts, method: 'GET' });
    return { status: r.status, ok: r.ok, finalUrl: r.url, lastModified: r.headers.get('last-modified') };
  } catch (e) {
    return { status: 0, ok: false, error: String(e?.cause?.code ?? e?.name ?? e) };
  }
}

const now = Date.now();
const results = [];
for (const s of sources) {
  if (!s.url || !/^https:\/\//.test(s.url)) { results.push({ id: s.id, skipped: 'no https url' }); continue; }
  results.push({ id: s.id, url: s.url, ...(await probe(s.url)) });
}
const stale = datapoints
  .filter((d) => d.retrieved && (now - Date.parse(d.retrieved)) / 864e5 > STALE_DAYS)
  .map((d) => ({ id: d.id, retrieved: d.retrieved }));

const report = { checkedAt: new Date().toISOString(), dbVersion, staleDays: STALE_DAYS, sources: results, staleDatapoints: stale };
writeFileSync('data-check-report.json', JSON.stringify(report, null, 2));

const bad = results.filter((r) => !r.skipped && !r.ok);
console.log(`## Source check – DB ${dbVersion}\n`);
console.log(`- Sources checked: ${results.filter((r) => !r.skipped).length}, unreachable/non-2xx: ${bad.length}`);
console.log(`- Datapoints older than ${STALE_DAYS} days: ${stale.length}\n`);
for (const r of bad) console.log(`- ⚠ \`${r.id}\` → ${r.status || r.error} ${r.url}`);
for (const d of stale) console.log(`- ⏳ \`${d.id}\` retrieved ${d.retrieved}`);
console.log('\nReview flagged items manually and enter any changed value as a new datapoint version (Database page).');
