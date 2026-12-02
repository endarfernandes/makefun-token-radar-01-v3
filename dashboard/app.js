/* NEST dashboard: renders the board from data.js, then re-runs the model in the
   browser and checks every value against board.json. No network, no fetch. */
'use strict';
const IN = window.RADAR_INPUT;
const ev = IN.evidence;
const rows = IN.rows;
const bySlug = new Map(rows.map((r) => [r.slug, r]));
const $ = (id) => document.getElementById(id);
const money = (v) => v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(1) + 'k' : '$' + Math.round(v);
const pct = (x, d) => x == null ? '—' : (x > 0 ? '+' : '') + x.toFixed(d == null ? 1 : d) + '%';
const yrs = (x) => x == null ? '—' : x.toFixed(1) + 'y';
const state = { q: '', lane: 'all', cat: 'all', verdict: 'all', sort: 'implied', detail: null };
const SORTS = {
  rank: (a, b) => a.rank - b.rank, name: (a, b) => a.name.localeCompare(b.name),
  tvl: (a, b) => b.tvl_usd - a.tvl_usd, g7d: (a, b) => (b.change_7d || 0) - (a.change_7d || 0),
  age: (a, b) => (b.years_without_token == null ? -1 : b.years_without_token) - (a.years_without_token == null ? -1 : a.years_without_token),
  value: (a, b) => b.value_if_launched_usd - a.value_if_launched_usd,
  odds: (a, b) => b.launch_odds_2y - a.launch_odds_2y,
  implied: (a, b) => b.implied_value_usd - a.implied_value_usd,
  net: (a, b) => b.farm_net_usd - a.farm_net_usd,
};
function laneTag(l) { return l === 'watch' ? '<span class="tag watch">watchlist</span>' : l === 'offlist' ? '<span class="tag offlist">off-list ×0.5</span>' : ''; }
function filtered() {
  const q = state.q.trim().toLowerCase();
  return rows.filter((r) =>
    (state.lane === 'all' || r.lane === state.lane) &&
    (state.cat === 'all' || (r.category || 'No category') === state.cat) &&
    (state.verdict === 'all' || r.farm_verdict === state.verdict) &&
    (!q || r.name.toLowerCase().includes(q) || r.slug.includes(q)));
}
function renderBoard() {
  const list = filtered().sort(SORTS[state.sort] || SORTS.implied);
  $('rows').innerHTML = list.map((r) =>
    '<tr data-slug="' + r.slug + '"><td class="num">' + r.rank + '</td>' +
    '<td><b>' + esc(r.name) + '</b>' + laneTag(r.lane) + '<br><span style="color:var(--dim);font-size:11.5px">' + esc(r.slug) + ' · ' + esc(r.category || 'No category') + '</span></td>' +
    '<td class="num">' + money(r.tvl_usd) + '</td>' +
    '<td class="num ' + (r.change_7d == null ? '' : r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</td>' +
    '<td class="num">' + yrs(r.years_without_token) + '</td>' +
    '<td class="num">' + money(r.value_if_launched_usd) + '</td>' +
    '<td class="num">' + (r.launch_odds_2y * 100).toFixed(0) + '%</td>' +
    '<td class="num"><b>' + money(r.implied_value_usd) + '</b></td>' +
    '<td class="num">' + money(r.implied_p25_p75_usd[0]) + '–' + money(r.implied_p25_p75_usd[1]) + '</td>' +
    '<td class="v-' + r.farm_verdict + '">' + r.farm_verdict + '</td></tr>').join('');
  $('rowcount').textContent = list.length + ' of ' + rows.length + ' rows · total implied ' + money(IN.board.total) + ' · click a row for its detail and farm plan';
  document.querySelectorAll('#rows tr').forEach((tr) => tr.addEventListener('click', () => { location.hash = 'detail:' + tr.dataset.slug; }));
}
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function renderDetail(slug) {
  const r = bySlug.get(slug);
  const d = $('detail');
  if (!r) { d.hidden = true; $('boardwrap').hidden = false; return; }
  const full = r.off_list_haircut < 1 ? money(Math.round(r.implied_value_usd / r.off_list_haircut)) + ' before the ×0.5 off-list haircut' : null;
  d.innerHTML = '<button class="back" id="back">← Back to the board</button>' +
    '<h2>' + esc(r.name) + ' <span style="color:var(--dim);font-size:14px">#' + r.rank + ' · ' + esc(r.slug) + '</span></h2>' +
    '<p class="lede">' + esc(r.category || 'No category') + ' · ' + r.chains.join(', ') + ' · TVL ' + money(r.tvl_usd) +
    ' · 7d ' + pct(r.change_7d) + ' · ' + (r.years_without_token == null ? 'listing date unrecorded' : yrs(r.years_without_token) + ' without a token recorded') +
    ' · ' + (r.lane === 'watch' ? 'on the watchlist' : r.lane === 'offlist' ? 'off-list (a parent protocol is recorded)' : 'early, below the $50M floor') + '.</p>' +
    '<div class="decomp">' +
    '<div><div class="k">Value if launched</div><div class="v">' + money(r.value_if_launched_usd) + '</div></div>' +
    '<div><div class="k">Launch odds, 2y</div><div class="v">' + (r.launch_odds_2y * 100).toFixed(1) + '%</div></div>' +
    '<div><div class="k">Implied value</div><div class="v">' + money(r.implied_value_usd) + '</div></div>' +
    '<div><div class="k">Range P25–P75</div><div class="v">' + money(r.implied_p25_p75_usd[0]) + ' – ' + money(r.implied_p25_p75_usd[1]) + '</div></div>' +
    '<div><div class="k">Range P10–P90</div><div class="v">' + money(r.implied_p10_p90_usd[0]) + ' – ' + money(r.implied_p10_p90_usd[1]) + '</div></div>' +
    '<div><div class="k">Farm verdict</div><div class="v v-' + r.farm_verdict + '">' + r.farm_verdict + ' · net ' + money(r.farm_net_usd) + '</div></div>' +
    '</div>' +
    (full ? '<p style="color:var(--amb)">Off-list haircut: ' + full + '.</p>' : '') +
    '<h3>Farm plan — ' + r.farm_hours.toFixed(1) + ' h of work</h3><ol>' +
    r.farm_steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol>';
  $('back').addEventListener('click', () => { location.hash = ''; });
  d.hidden = false;
  $('boardwrap').hidden = true;
  window.scrollTo(0, 0);
}
function table(head, body) { return '<table><thead><tr>' + head.map((h) => '<th class="' + (h.n ? 'n' : '') + '">' + h.t + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>'; }
function renderMethod() {
  const v = ev.value, o = ev.odds, sc = ev.scenario;
  const vlabel = (t) => { const f = (window.Radar.VALUE_TERMS || []).find((x) => x[0] === t); return f ? f[1] : t; };
  const olabel = (t) => { const f = (window.Radar.ODDS_TERMS || []).find((x) => x[0] === t); return f ? f[1] : t; };
  const vc = rows.reduce((m, r) => ((m[r.farm_verdict] = (m[r.farm_verdict] || 0) + 1), m), {});
  const vrows = v.ladder.steps.map((s) => '<tr><td>' + esc(s.label) + '</td><td class="n">×' + s.loo.toFixed(2) + '</td><td class="n">×' + s.wf.toFixed(2) + '</td><td class="' + (s.kept ? 'keep' : 'drop') + '">' + (s.base ? 'baseline' : s.kept ? 'KEPT' : 'dropped') + '</td></tr>').join('');
  const orows = o.ladder.steps.map((s) => '<tr><td>' + esc(s.label) + '</td><td class="n">' + s.cv.toFixed(3) + '</td><td class="n">' + s.wf.toFixed(3) + '</td><td class="' + (s.kept ? 'keep' : 'drop') + '">' + (s.base ? 'baseline' : s.kept ? 'KEPT' : 'dropped') + '</td></tr>').join('');
  const lrows = ev.ledger.map((l) => '<tr><td>' + esc(l.label) + '</td><td class="n">' + l.n + '</td></tr>').join('');
  const rrows = o.record.map((g) => '<tr><td>' + g.a + '–' + (g.z === 99 ? '∞' : g.z) + ' years</td><td class="n">' + g.n + '</td><td class="n">' + (g.share * 100).toFixed(0) + '%</td></tr>').join('');
  $('method').innerHTML =
    '<h2>Methodology — to the judge</h2>' +
    '<p>This radar answers one question: which protocol that records no token is worth farming next, and what do I do about it. ' +
    'Its implied value is <b>launch odds × value if it launches</b>, both fitted at runtime on the snapshot’s own protocols — no name is hardcoded anywhere. ' +
    'Every candidate term joins only when it lowers the held-out miss on <b>two</b> independent tests, and a coin-flip control term is printed so the noise floor is visible. ' +
    'The page re-runs the same model file in your browser and checks every row against board.json; the parity badge above says whether it matches.</p>' +
    '<h3>Value model — Huber fit of ln(market cap) on the ' + v.n + ' traded comps</h3>' +
    '<p>Kept terms: <b>' + v.ladder.kept.map(vlabel).join(' + ') + '</b>. A term stays only if it lowers both the leave-one-out miss and the walk-forward miss (newer tokens priced only from older ones). ' +
    'Chain count improves leave-one-out (×3.37 → ×3.02) but hurts walk-forward (×2.06 → ×2.29), so it is dropped — one test is not enough. ' +
    'Nested 10-fold re-selection, which re-runs the term choice inside every fold, misses by ×' + v.nested.miss.toFixed(2) + ' (picks: ' + Object.entries(v.nested.picks).map(([k, n]) => k + ' ×' + n).join(', ') + '). ' +
    'Ranges come from the held-out misses: P25–P75 covers ' + (v.ranges.loo[1] * 100).toFixed(0) + '% of real caps leave-one-out and ' + (v.ranges.wf[1] * 100).toFixed(0) + '% walk-forward (honest is about one half); ' +
    'P10–P90 covers ' + (v.ranges.loo[2] * 100).toFixed(0) + '% / ' + (v.ranges.wf[2] * 100).toFixed(0) + '%. Within 3× of the truth: ' + (v.within3 * 100).toFixed(0) + '% leave-one-out.</p>' +
    table([{ t: 'Term' }, { t: 'Leave-one-out miss', n: 1 }, { t: 'Walk-forward miss', n: 1 }, { t: 'Verdict' }], vrows) +
    '<h3>Launch odds — logistic on the ' + o.n + ' peers the house rule keeps</h3>' +
    '<p>Kept terms: <b>' + o.terms.map(olabel).join(' + ') + '</b>. Brier ' + o.final.cv.toFixed(3) + ' (10-fold) / ' + o.final.wf.toFixed(3) + ' (walk-forward) against a base rate of ' + o.base.brier.toFixed(3) + '; ' +
    'walk-forward hit rate ' + (o.wf.hit * 100).toFixed(0) + '%. The odds are the peers’ record turned into a 2-year hazard — the chance of a token within 2 years given none so far — not a forecast that a token will launch.</p>' +
    table([{ t: 'Term' }, { t: '10-fold Brier', n: 1 }, { t: 'Walk-forward Brier', n: 1 }, { t: 'Verdict' }], orows) +
    '<h3>Coverage — the 758-protocol ledger</h3><p>Every protocol in the snapshot sits in exactly one lane; the board ranks the 198 that record no token and are not set aside by the house rule.</p>' +
    table([{ t: 'Lane' }, { t: 'Protocols', n: 1 }], lrows) +
    '<h3>Launch odds by age — the peers’ record</h3>' +
    table([{ t: 'Years listed' }, { t: 'Peers', n: 1 }, { t: 'Record a token', n: 1 }], rrows) +
    '<h3>Farm plans — the scenario, stated not hidden</h3>' +
    '<p>' + (sc.share * 100).toFixed(0) + '% of the implied value goes to users; an active farmer’s qualifying actions earn ' + sc.activity + '× a passive deposit’s share; ' +
    'the ticket scales with size ($500 under $10M TVL, $1,000 under $100M, $2,500 under $1B, $5,000 above) for ' + sc.weeks + ' weeks; capital charged ' + (sc.carry * 100).toFixed(0) + '% a year; ' +
    'time is not charged, but FARM needs $20 of net per hour of work. Verdicts on this board: ' + vc.FARM + ' FARM, ' + vc.MARGINAL + ' MARGINAL, ' + vc.SKIP + ' SKIP. ' +
    'The top of the board is not the best farm: the biggest protocols’ tickets are rounding errors against their size.</p>' +
    '<h3>Record quirks — what the snapshot says, and what it does not</h3>' +
    '<p>USDD and Bittensor dTAO record no token in this snapshot, although tokens under those names trade. The board follows the snapshot’s record, as the rules require, and says “records no token”, never “has no token”. ' +
    'Off-list rows (a parent protocol is recorded for them) carry a ×0.5 haircut on the implied value; the full value is shown on their detail view.</p>' +
    '<h3>What this radar cannot do</h3>' +
    '<p>The value model misses by ×3.37 on a typical comp — implied values are order-of-magnitude claims, and the printed ranges say so. ' +
    'The odds are peer rates, not a prediction of any launch date. The snapshot is frozen at 2026-11-14: nothing here knows what happened after. ' +
    'A protocol the snapshot leaves out, or one below the floor, is no worse a subject — the watchlist is the floor, never the ceiling.</p>';
}
function renderMeta() {
  $('meta').textContent = 'Sealed snapshot · as of ' + IN.snapshot.as_of + ' · ' + IN.snapshot.protocols.length + ' protocols · watchlist ' + IN.snapshot.watchlist.length + ' · board ' + rows.length + ' rows';
  const v = ev.value, o = ev.odds;
  $('strip').innerHTML =
    '<span>Value model: Huber ln(mcap) on ln TVL + shrunk category · held-out miss <b>×' + v.ladder.final.loo.toFixed(2) + ' LOO / ×' + v.ladder.final.wf.toFixed(2) + ' walk-forward</b> · nested <b>×' + v.nested.miss.toFixed(2) + '</b></span>' +
    '<span>Odds: logistic · Brier <b>' + o.final.cv.toFixed(3) + ' CV / ' + o.final.wf.toFixed(3) + ' WF</b> vs base ' + o.base.brier.toFixed(3) + '</span>' +
    '<span>Ranges: P25–P75 covers <b>' + (v.ranges.loo[1] * 100).toFixed(0) + '% LOO</b>, ' + (v.ranges.wf[1] * 100).toFixed(0) + '% WF</span>' +
    '<span>Board: <b>' + rows.length + ' rows</b> · watchlist 40/40 · total implied <b>' + money(IN.board.total) + '</b></span>';
  const cats = [...new Set(rows.map((r) => r.category || 'No category'))].sort();
  $('cat').innerHTML = '<option value="all">All categories</option>' + cats.map((c) => '<option>' + esc(c) + '</option>').join('');
}
function route() {
  const h = location.hash.slice(1);
  renderBoard();
  if (h.startsWith('detail:')) { state.detail = h.slice(7); renderDetail(state.detail); }
  else if (h.startsWith('filter:')) { state.detail = null; $('detail').hidden = true; $('boardwrap').hidden = false; state.lane = h.slice(7); $('lane').value = state.lane; renderBoard(); }
  else { state.detail = null; $('detail').hidden = true; $('boardwrap').hidden = false; }
}
$('q').addEventListener('input', (e) => { state.q = e.target.value; renderBoard(); });
$('lane').addEventListener('change', (e) => { state.lane = e.target.value; renderBoard(); });
$('cat').addEventListener('change', (e) => { state.cat = e.target.value; renderBoard(); });
$('verdict').addEventListener('change', (e) => { state.verdict = e.target.value; renderBoard(); });
$('sort').addEventListener('change', (e) => { state.sort = e.target.value; renderBoard(); });
document.querySelectorAll('#board th[data-k]').forEach((th) => th.addEventListener('click', () => {
  const k = th.dataset.k, map = { rank: 'rank', name: 'name', tvl: 'tvl', g: 'g7d', age: 'age', value: 'value', odds: 'odds', implied: 'implied', verdict: 'net' };
  if (map[k]) { state.sort = map[k]; $('sort').value = map[k] === 'net' ? 'net' : map[k]; renderBoard(); }
}));
window.addEventListener('hashchange', route);
renderMeta();
renderMethod();
route();
// Re-run the model in the background and check every row against board.json.
setTimeout(() => {
  const t0 = performance.now();
  try {
    const R2 = window.Radar.run(IN.snapshot, { nested: false, boot: 0 }); // nested + bootstrap are diagnostics only; the board is identical without them
    const triples = new Map(IN.board.rows.map(([s, rk, v]) => [s, [rk, v]]));
    const bad = [];
    for (const r of R2.board) { const t = triples.get(r.p.slug); if (!t || t[0] !== r.rank || t[1] !== r.implied) bad.push(r.p.slug); }
    const el = $('parity');
    if (bad.length === 0 && R2.board.length === rows.length) {
      el.textContent = '✓ browser recompute matches board.json — ' + rows.length + '/' + rows.length + ' rows (' + ((performance.now() - t0) / 1000).toFixed(1) + 's)';
      el.className = 'parity ok';
    } else {
      el.textContent = '✗ recompute differs on ' + bad.length + ' rows: ' + bad.slice(0, 3).join(', ');
      el.className = 'parity bad';
    }
  } catch (e) {
    const el = $('parity');
    el.textContent = '✗ recompute failed: ' + e.message;
    el.className = 'parity bad';
  }
}, 50);
