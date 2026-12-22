// Lighthouse measurement for Chat Wrapped (landing + results). Adds NO repo dependency.
//
// One-time setup (any folder outside the repo):
//   PowerShell:  mkdir $env:TEMP\cw-lh; cd $env:TEMP\cw-lh; npm init -y; npm i lighthouse puppeteer-core
//
// Each run (from the repo root):
//   npm run build            (set $env:NEXT_PUBLIC_SITE_URL first if you want the real canonical URL)
//   node e2e/serve.mjs       (in a second terminal; serves out\ on http://127.0.0.1:4173)
//   $env:LH_MODULES="$env:TEMP\cw-lh"; $env:LH_OUT="docs\lighthouse-after.json"; node scripts/lighthouse.mjs
//
// Env: LH_MODULES (required) folder holding node_modules with lighthouse + puppeteer-core
//      LH_URL (default http://127.0.0.1:4173/)   LH_RUNS (default 3)   LH_OUT (default docs/lighthouse-latest.json)
//      CHROME_PATH (default: Chromium installed by Playwright)
//
// Landing: Lighthouse navigation mode, mobile preset, median of LH_RUNS runs.
// Results: user flow = navigate -> timespan around clicking "Try with sample group chat" -> snapshot.
//   The timespan gives interaction-time performance metrics (no overall Performance score exists for it);
//   the snapshot gives accessibility / best-practices / seo scores for the results screen.

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MODULES = process.env.LH_MODULES;
if (!MODULES) {
  console.error('Set LH_MODULES to the folder where you ran: npm i lighthouse puppeteer-core (see header comment).');
  process.exit(1);
}
const URL_ = process.env.LH_URL ?? 'http://127.0.0.1:4173/';
const RUNS = Number(process.env.LH_RUNS ?? 3);
const OUT = path.resolve(process.env.LH_OUT ?? 'docs/lighthouse-latest.json');

const req = createRequire(path.join(path.resolve(MODULES), 'noop.js'));
const imp = (name) => import(pathToFileURL(req.resolve(name)).href);
const lhMod = await imp('lighthouse');
const lighthouse = lhMod.default;
const { startFlow } = lhMod;
const puppeteer = (await imp('puppeteer-core')).default;

const chromePath =
  process.env.CHROME_PATH ??
  createRequire(path.resolve('package.json'))('@playwright/test').chromium.executablePath();

const launch = () =>
  puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox'] });

const CATS = ['performance', 'accessibility', 'best-practices', 'seo'];
const METRICS = {
  fcp: 'first-contentful-paint',
  lcp: 'largest-contentful-paint',
  tbt: 'total-blocking-time',
  cls: 'cumulative-layout-shift',
  speedIndex: 'speed-index',
  inp: 'interaction-to-next-paint',
  totalByteWeight: 'total-byte-weight',
};

const median = (xs) => {
  const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const round = (x, d = 0) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);

function summarize(lhr) {
  const scores = {};
  const failed = {};
  for (const c of CATS) {
    const cat = lhr.categories[c];
    scores[c] = cat?.score == null ? null : Math.round(cat.score * 100);
    failed[c] = (cat?.auditRefs ?? [])
      .map((r) => lhr.audits[r.id])
      .filter((a) => a && a.score !== null && a.score < (c === 'performance' ? 0.9 : 1) &&
        !['manual', 'notApplicable', 'informative', 'error'].includes(a.scoreDisplayMode))
      .map((a) => ({ id: a.id, title: a.title, score: a.score }));
  }
  const metrics = {};
  for (const [k, id] of Object.entries(METRICS)) metrics[k] = lhr.audits[id]?.numericValue ?? null;
  return { scores, metrics, failed };
}

// ---- Landing: N navigation runs ----
const landingRuns = [];
for (let i = 0; i < RUNS; i++) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    const res = await lighthouse(URL_, { output: 'json', logLevel: 'error', onlyCategories: CATS }, undefined, page);
    landingRuns.push(summarize(res.lhr));
    console.error(`landing run ${i + 1}/${RUNS} done (perf ${landingRuns[i].scores.performance})`);
  } finally {
    await browser.close();
  }
}
const medScores = Object.fromEntries(CATS.map((c) => [c, median(landingRuns.map((r) => r.scores[c]))]));
const medMetrics = Object.fromEntries(Object.keys(METRICS).map((k) => [k, median(landingRuns.map((r) => r.metrics[k]))]));
// Failed audits come from the run whose performance score is the median (closest to it).
const repRun = [...landingRuns].sort((a, b) => Math.abs(a.scores.performance - medScores.performance) - Math.abs(b.scores.performance - medScores.performance))[0];

// ---- Results: user flow ----
const flowBrowser = await launch();
let results;
try {
  const page = await flowBrowser.newPage();
  const flow = await startFlow(page, { name: 'Chat Wrapped results' });
  await flow.navigate(URL_, { stepName: 'Landing (flow navigate)' });
  await flow.startTimespan({ stepName: 'Click sample chat -> results' });
  await page.locator('::-p-text(Try with sample group chat)').click();
  await page.waitForSelector('[data-cards-grid][aria-busy="false"]');
  await page.waitForSelector('#card-1', { visible: true });
  await flow.endTimespan();
  await flow.snapshot({ stepName: 'Results snapshot' });
  const steps = (await flow.createFlowResult()).steps;
  const ts = steps.find((s) => s.lhr.gatherMode === 'timespan');
  const snap = steps.find((s) => s.lhr.gatherMode === 'snapshot');
  results = { timespan: summarize(ts.lhr), snapshot: summarize(snap.lhr) };
} finally {
  await flowBrowser.close();
}

const out = {
  measuredAt: new Date().toISOString(),
  url: URL_,
  preset: 'mobile (Lighthouse default emulation + simulated throttling)',
  runs: RUNS,
  landing: { mode: 'navigation', medianScores: medScores, medianMetrics: medMetrics, failedAudits: repRun.failed, perRunScores: landingRuns.map((r) => r.scores) },
  results: {
    snapshot: { mode: 'snapshot', note: 'No Performance score exists in snapshot mode.', scores: results.snapshot.scores, failedAudits: results.snapshot.failed },
    timespan: { mode: 'timespan', note: 'Interaction-time metrics around the sample click; no Performance score.', metrics: results.timespan.metrics, scores: results.timespan.scores, failedAudits: results.timespan.failed.performance },
  },
};
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');

const f = (x, d = 0) => (x == null ? 'n/a' : round(x, d));
const ms = (x) => (x == null ? 'n/a' : `${round(x)} ms`);
console.log(`\nLanding (navigation, mobile, median of ${RUNS})`);
console.log('| Performance | Accessibility | Best Practices | SEO |');
console.log('|---|---|---|---|');
console.log(`| ${CATS.map((c) => f(medScores[c])).join(' | ')} |`);
console.log(`FCP ${ms(medMetrics.fcp)} | LCP ${ms(medMetrics.lcp)} | TBT ${ms(medMetrics.tbt)} | CLS ${f(medMetrics.cls, 3)} | SI ${ms(medMetrics.speedIndex)} | bytes ${f(medMetrics.totalByteWeight)}`);
console.log('\nResults (snapshot) scores:', CATS.slice(1).map((c) => `${c} ${f(results.snapshot.scores[c])}`).join(' | '));
const t = results.timespan.metrics;
console.log(`Results (timespan around click): TBT ${ms(t.tbt)} | CLS ${f(t.cls, 3)} | INP ${ms(t.inp)}`);
for (const [label, set] of [['landing', repRun.failed], ['results snapshot', results.snapshot.failed]]) {
  for (const c of CATS) if (set[c]?.length) console.log(`Failed [${label}/${c}]: ${set[c].map((a) => a.id).join(', ')}`);
}
console.log(`\nSaved ${OUT}`);
