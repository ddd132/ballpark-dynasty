import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Season = await import('../docs/season.js');
const Farm = require('../docs/farm.js');
const Dynasty = require('../docs/career.js');
const TeamHall = require('../docs/hall.js');
globalThis.Season = Season;

const src = fs.readFileSync(new URL('../docs/scoreboard.js', import.meta.url), 'utf8');

function batLine({ G = 100, PA = 400, AB = 360, H = 100, d = 20, tr = 2, HR = 20, BB = 35, HBP = 5, SF = 0, SO = 70, R = 60, RBI = 60, SB = 5, CS = 2, SH = 0, GDP = 5, GS = 100 } = {}) {
  return { G, GS, PA, AB, R, H, '2B': d, '3B': tr, HR, RBI, BB, HBP, SO, SB, CS, SF, SH, GDP };
}
function pitchLine({ G = 30, GS = 30, W = 12, L = 8, HLD = 0, SV = 0, BS = 0, O = 540, BF = 750, P = 2800, H = 160, R = 75, ER = 72, HR = 18, BB = 50, HBP = 5, SO = 180 } = {}) {
  return { G, GS, W, L, HLD, SV, BS, O, BF, P, H, R, ER, HR, BB, HBP, SO };
}

// Season 1 (1995): league average ~ .330 OBP, .420 SLG, 4.00 ERA
const s1995 = {
  year: 1995,
  manager: 'LAN',
  usage: {},
  results: [{ day: 0 }],
  names: { 1: 'Star Bat', 2: 'Avg Bat', 3: 'Ace Arm', 4: 'Avg Arm', 5: 'Zero ERA', 6: 'Walk Only' },
  byTeam: {
    LAN: {
      w: 90, l: 54, r: 700, ra: 580, last: ['W'], home: 72, homeW: 48,
      stats: {
        1: { bat: batLine({ PA: 400, AB: 350, H: 120, d: 30, tr: 5, HR: 35, BB: 45, HBP: 5 }), pitch: { G: 0 }, field: { RF: { O: 3000, GS: 100, Plays: 200, E: 3 } } },
        3: { bat: { G: 0 }, pitch: pitchLine({ O: 540, ER: 54 }), field: {} }, // 2.70 ERA
        5: { bat: { G: 0 }, pitch: pitchLine({ O: 30, ER: 0 }), field: {} }, // 0.00 ERA
        6: { bat: batLine({ G: 1, PA: 2, AB: 0, H: 0, d: 0, tr: 0, HR: 0, BB: 2, HBP: 0 }), pitch: { G: 0 }, field: {} },
      },
    },
    NYA: {
      w: 72, l: 72, r: 620, ra: 620, last: ['L'], home: 72, homeW: 36,
      stats: {
        2: { bat: batLine({ PA: 1200, AB: 1080, H: 280, d: 50, tr: 5, HR: 30, BB: 110, HBP: 10 }), pitch: { G: 0 }, field: { CF: { O: 3000, GS: 100, Plays: 200, E: 3 } } },
        4: { bat: { G: 0 }, pitch: pitchLine({ O: 1620, ER: 258 }), field: {} }, // 4.30 ERA
      },
    },
  },
};

// Season 2 (2000): higher offense environment (~ .370 OBP, .500 SLG, 5.00 ERA)
const s2000 = {
  year: 2000,
  manager: 'LAN',
  usage: {},
  results: [{ day: 0 }, { day: 1 }],
  names: { 1: 'Star Bat', 2: 'Avg Bat', 3: 'Ace Arm', 4: 'Avg Arm' },
  byTeam: {
    LAN: {
      w: 88, l: 74, r: 800, ra: 720, last: ['W'], home: 81, homeW: 48,
      stats: {
        1: { bat: batLine({ PA: 600, AB: 520, H: 170, d: 35, tr: 3, HR: 40, BB: 70, HBP: 10 }), pitch: { G: 0 }, field: { RF: { O: 3500, GS: 140, Plays: 240, E: 4 } } },
        3: { bat: { G: 0 }, pitch: pitchLine({ O: 600, ER: 80 }), field: {} }, // 3.60 ERA
      },
    },
    NYA: {
      w: 81, l: 81, r: 780, ra: 780, last: ['W'], home: 81, homeW: 41,
      stats: {
        2: { bat: batLine({ PA: 1400, AB: 1220, H: 360, d: 75, tr: 8, HR: 65, BB: 165, HBP: 15 }), pitch: { G: 0 }, field: { CF: { O: 3500, GS: 140, Plays: 240, E: 4 } } },
        4: { bat: { G: 0 }, pitch: pitchLine({ O: 1800, ER: 360 }), field: {} }, // 5.40 ERA
      },
    },
  },
};

const w = {
  year: 2000,
  day: 162,
  me: 'LAN',
  phase: 'season',
  season: s2000,
  archive: { 1995: JSON.stringify(s1995) },
  ps: [
    { id: 1, name: 'Star Bat', r: 'B', pos: 'RF', start: 1995 },
    { id: 3, name: 'Ace Arm', r: 'P', pos: 'P', start: 1995 },
    { id: 5, name: 'Zero ERA', r: 'P', pos: 'P', start: 1995 },
    { id: 6, name: 'Walk Only', r: 'B', pos: 'DH', start: 1995 },
  ],
};

const ctx = {
  Season,
  Farm,
  Dynasty,
  TeamHall,
  w,
  O: {
    by: (world, id) => world.ps.find((p) => p.id === Number(id)),
    date: (y, d) => `${y}-04-${String(d + 1).padStart(2, '0')}`,
    rules: () => ({ len: 187 }),
  },
  esc: (s) => String(s ?? ''),
  btn: (id, label) => `[${id}:${label}]`,
  line: (k, v) => `${k}:${v}|`,
  code: (t) => t,
  teamName: (t) => t,
  winter: () => false,
  october: () => false,
  $: () => ({}),
  view: 'stats',
};

vm.createContext(ctx);
vm.runInContext(src, ctx);

// 1. Verify league averages & single-season MLB OPS+ / ERA+
const lg1995 = ctx.mlbAvg6(s1995);
const lg2000 = ctx.mlbAvg6(s2000);
assert.ok(lg1995.obp > 0.3 && lg1995.obp < 0.4);
assert.ok(lg1995.era > 3.5 && lg1995.era < 4.5);
assert.ok(lg2000.era > lg1995.era, '2000 should be a higher-scoring environment than 1995');

const starBat1995 = Season.rates(s1995.byTeam.LAN.stats[1].bat, 'bat');
const starOpsPlus1995 = ctx.mlbPlus6(starBat1995, lg1995, false);
const expectedStar1995 = Math.round(100 * (starBat1995.OBP / lg1995.obp + starBat1995.SLG / lg1995.slg - 1));
assert.strictEqual(starOpsPlus1995, expectedStar1995);
assert.ok(starOpsPlus1995 > 140, `Expected elite OPS+ > 140, got ${starOpsPlus1995}`);

const aceArm1995 = Season.rates(s1995.byTeam.LAN.stats[3].pitch, 'pitch');
const aceEraPlus1995 = ctx.mlbPlus6(aceArm1995, lg1995, true);
assert.strictEqual(aceEraPlus1995, Math.round((100 * lg1995.era) / aceArm1995.ERA));
assert.ok(aceEraPlus1995 > 130, `Expected elite ERA+ > 130, got ${aceEraPlus1995}`);

// Edge cases: 0.00 ERA and 0 AB should return null (rendered as —), never Infinity or NaN
assert.strictEqual(ctx.mlbPlus6(Season.rates(s1995.byTeam.LAN.stats[5].pitch, 'pitch'), lg1995, true), null);
assert.strictEqual(ctx.mlbPlus6(Season.rates(s1995.byTeam.LAN.stats[6].bat, 'bat'), lg1995, false), null);
console.log('PASS 1: MLB league avg, OPS+/ERA+ formulas, and 0.00 ERA / 0 AB edge cases');

// 2. Verify live mlbAvgCache invalidates when s.results grows
const beforeEra = ctx.mlbAvg6(s2000).era;
s2000.byTeam.NYA.stats[4].pitch.ER += 90;
s2000.results.push({ day: 2 });
const afterEra = ctx.mlbAvg6(s2000).era;
assert.ok(afterEra > beforeEra, 'live season mlbAvgCache must refresh when new games are added');
// restore
s2000.byTeam.NYA.stats[4].pitch.ER -= 90;
s2000.results.pop();
console.log('PASS 2: live season mlbAvgCache invalidates on new games');

// 3. Verify careerTable (season rows + career summary card + career total row) & playerSeason & playerCareerMetrics
const batCard = ctx.careerTable(w.ps[0]);
assert.ok(batCard.html.includes('OPS+'), 'batter career table includes OPS+');
assert.ok(batCard.html.includes(String(starOpsPlus1995)), '1995 MLB row shows computed OPS+');
const batMetrics = ctx.playerCareerMetrics(w.ps[0], 'B');
assert.ok(Number.isInteger(batMetrics.season.rates['OPS+']), 'season metrics include MLB OPS+');
assert.ok(Number.isInteger(batMetrics.career.rates['OPS+']), 'career metrics include era-weighted MLB OPS+');
assert.ok(batCard.html.includes('OPS+ ' + batMetrics.career.rates['OPS+']), 'career summary card shows career OPS+');

const pitchCard = ctx.careerTable(w.ps[1]);
assert.ok(pitchCard.html.includes('ERA+'), 'pitcher career table includes ERA+');
assert.ok(pitchCard.html.includes(String(aceEraPlus1995)), '1995 MLB row shows computed ERA+');
const pitchMetrics = ctx.playerCareerMetrics(w.ps[1], 'P');
assert.ok(Number.isInteger(pitchMetrics.season.rates['ERA+']), 'season metrics include MLB ERA+');
assert.ok(Number.isInteger(pitchMetrics.career.rates['ERA+']), 'career metrics include era-weighted MLB ERA+');
assert.ok(pitchCard.html.includes('ERA+ ' + pitchMetrics.career.rates['ERA+']), 'career summary card shows career ERA+');

const batSeasonHtml = ctx.playerSeason(w.ps[0]);
assert.ok(batSeasonHtml.includes('OPS+') && batSeasonHtml.includes(String(batMetrics.season.rates['OPS+'])));
const pitchSeasonHtml = ctx.playerSeason(w.ps[1]);
assert.ok(pitchSeasonHtml.includes('ERA+') && pitchSeasonHtml.includes(String(pitchMetrics.season.rates['ERA+'])));
console.log('PASS 3: playerSeason, playerCareerMetrics, career summary card, and season-by-season MLB rows + totals');

// 4. Verify leaderboards (single-season stats6 & career stats6Career) include OPS+ and ERA+ columns & values
const batBoard = ctx.stats6(s2000, 'ALL', 'bat');
assert.ok(batBoard.includes('[s-sort-OPS+:OPS+]'), 'single-season batting leaderboard has sortable OPS+ column');
assert.ok(batBoard.includes(String(batMetrics.season.rates['OPS+'])));

const pitchBoard = ctx.stats6(s2000, 'ALL', 'pitch');
assert.ok(pitchBoard.includes('[s-sort-ERA+:ERA+]'), 'single-season pitching leaderboard has sortable ERA+ column');
assert.ok(pitchBoard.includes(String(pitchMetrics.season.rates['ERA+'])));

const careerBatBoard = ctx.stats6Career('ALL', 'bat');
assert.ok(careerBatBoard.includes('[s-sort-OPS+:OPS+]'), 'career batting leaderboard has sortable OPS+ column');
assert.ok(careerBatBoard.includes(String(batMetrics.career.rates['OPS+'])));

const careerPitchBoard = ctx.stats6Career('ALL', 'pitch');
assert.ok(careerPitchBoard.includes('[s-sort-ERA+:ERA+]'), 'career pitching leaderboard has sortable ERA+ column');
assert.ok(careerPitchBoard.includes(String(pitchMetrics.career.rates['ERA+'])));
console.log('PASS 4: single-season and career leaderboards show sortable MLB OPS+ and ERA+');

// 5. A midseason promotion preserves the minor league row and uses only MLB stats for the career total.
const sample = structuredClone(s2000);
w.season = sample;
w.archive = {};
sample.farm = {
  1: { LAN6: { t: 'LAN', l: 6, G: 30, n: 100, h: 30, bb: 10, hbp: 0, d: 6, tr: 0, hr: 3, R: 20, rbi: 21, k: 16, sb: 5, cs: 1 } },
  3: { LAN6: { t: 'LAN', l: 6, G: 6, GS: 6, n: 130, O: 90, ER: 10, h: 25, R: 11, hr: 3, bb: 8, k: 33 } },
};
sample.minorAvg = { '6B': { obp: .33, slg: .4 }, '6P': { era: 4.5 } };
function readRows(p) {
  return Array.from(ctx.careerTable(p).html.matchAll(/<tr.*?>(.*?)<\/tr>/g),
    m => Array.from(m[1].matchAll(/<td>(.*?)<\/td>/g), cell => cell[1]));
}
// MLB benchmarks from the fixture are 790/2000 OBP, 977/1740 SLG, and 4.95 ERA.
for (const [i, key, mlb, aaa] of [[0, 'OPS+', 119, 146], [1, 'ERA+', 138, 150]]) {
  const p = w.ps[i], record = sample.byTeam.LAN.stats[p.id];
  delete sample.byTeam.LAN.stats[p.id];
  p.s = 'M';
  const before = readRows(p);
  assert.equal(before.find(r => r[2] === 'AAA').at(-1), String(aaa));
  assert.ok(!before.some(r => r[2] === 'MLB'));
  p.s = 'A';
  sample.byTeam.LAN.stats[p.id] = record;
  sample.results.push({ day: 3 + i });
  const rows = readRows(p);
  assert.equal(rows.find(r => r[2] === 'AAA').at(-1), String(aaa));
  assert.equal(rows.find(r => r[2] === 'MLB').at(-1), String(mlb));
  assert.equal(rows.find(r => r[0] === '生涯合計').at(-1), String(mlb));
  assert.equal(ctx.playerCareerMetrics(p, p.r).season.rates[key], mlb);
}
console.log('PASS 5: separate AAA and MLB values after promotion');

// 6. A two-way player gets both tables. Postseason boards omit regular-season indices.
sample.byTeam.LAN.stats[3].bat = sample.byTeam.LAN.stats[1].bat;
w.ps[1].pos = 'SP/DH';
sample.results.push({ day: 6 });
const dual = ctx.careerTable(w.ps[1]).html;
assert.ok(dual.includes('<th>ERA+</th>') && dual.includes('<th>OPS+</th>'));
assert.doesNotMatch(dual, /NaN|Infinity/);
for (const role of ['bat', 'pitch']) {
  assert.doesNotMatch(ctx.stats6({ ...s2000, october: true }, 'ALL', role), /s-sort-(ERA|OPS)\+/);
}
console.log('PASS 6: two-way career tables and postseason exclusions');

// 7. Check the actual on-screen notes in English, including team and postseason views.
const I18n = require('../docs/i18n.js');
for (const html of [batCard.html, batBoard, careerPitchBoard, ctx.stats6({ ...s2000, october: true }, 'LAN', 'pitch')]) {
  const note = html.split(/<[^>]*>/).find(s => s.includes('OPS+／ERA+'));
  assert.ok(note);
  assert.doesNotMatch(I18n.translateText(note), /[\u4e00-\u9fff]/);
}
console.log('PASS 7: bilingual career and leaderboard notes');

// 8. The museum uses team stints for club records and merges those stints for MLB records.
const traded = structuredClone(s2000);
traded.byTeam.NYA.stats[1] = {
  bat: batLine({ PA: 150, AB: 130, H: 20, d: 4, tr: 0, HR: 1, BB: 20, HBP: 0 }),
  pitch: { G: 0 }, field: {},
};
traded.byTeam.LAN.stats[7] = {
  bat: batLine({ G: 1, PA: 1, AB: 1, H: 1, d: 0, tr: 0, HR: 1, BB: 0, HBP: 0 }),
  pitch: { G: 0 }, field: {},
};
traded.names[7] = 'Short Sample';
const world = {
  ...w, season: traded, archive: { 1995: JSON.stringify(s1995), 2000: JSON.stringify(traded) },
  teams: { LAN: { name: 'LAN', teamHallOfFame: [] }, NYA: {} }, exchange: { trades: [] },
  ps: [...w.ps, { id: 7, name: 'Short Sample', r: 'B' }, { id: 2, name: 'Avg Bat', r: 'B' }],
};
const snapshot = JSON.stringify(world);
const elements = { orgview: {}, museumCount: {} };
const queue = [];
Object.assign(ctx, {
  w: world, view: 'hall', document: { addEventListener() {} }, sel: () => '',
  $: id => elements[id], setTimeout: fn => queue.push(fn), problem: err => { throw err; },
  staffCmd(k) {
    assert.equal(k, 'z-nav-museum');
    ctx.view = 'museum';
    elements.orgview.innerHTML = ctx.Front.page();
  },
});
for (const file of ['museum', 'front-ui', 'hall-ui']) {
  vm.runInContext(fs.readFileSync(new URL('../docs/' + file + '.js', import.meta.url), 'utf8'), ctx);
}
vm.runInContext('this.Front = Front; this.HallUI = HallUI;', ctx);
const m = ctx.museum(world, TeamHall);
m.add(s1995);
m.add(traded);
const club = m.totals.get('LAN/1'), league = m.totals.get('all/1');
assert.equal(club.PA, 1000);
assert.equal(league.PA, 1150);
assert.notEqual(club['OPS+'], league['OPS+']);
assert.equal(league['OPS+'], ctx.playerCareerMetrics(world.ps[0], 'B').career.rates['OPS+']);
assert.equal(m.totals.get('LAN/6')['OPS+'], null);
assert.equal(m.totals.get('LAN/3')['OPS+'], null);
assert.equal(m.lines.find(r => r.id === 1 && r.y === 1995)['OPS+'], starOpsPlus1995);
assert.ok(ctx.stats6Career('LAN', 'bat').includes('>' + club['OPS+'] + '</span>'));
console.log('PASS 8: museum team and league career OPS+ match the player and statistics pages');

// 9. Follow the Hall shortcut through the asynchronous archive build, then switch scopes and filters.
const html = () => elements.orgview.innerHTML;
const careerBoard = () => html().split('單季紀錄 · 分隊計')[0];
const seasonBoard = () => html().split('單季紀錄 · 分隊計')[1];
assert.ok(ctx.HallUI.page().includes('[f-careerOps:生涯 OPS+ 紀錄榜]'));
ctx.Front.command('f-careerOps');
while (queue.length) await queue.shift()();
assert.ok(html().includes('生涯累積 · OPS+'));
assert.ok(careerBoard().includes('尚無符合門檻的球員。'));
assert.ok(!careerBoard().includes('Star Bat') && seasonBoard().includes('Star Bat'));
assert.ok(!html().includes('Short Sample'));
assert.ok(!html().includes('Walk Only'));
ctx.Front.command('f-ops-all');
assert.ok(seasonBoard().includes('Short Sample') && !careerBoard().includes('Short Sample'));
assert.ok(!careerBoard().includes('Star Bat'));
ctx.Front.command('f-scope-all');
assert.ok(html().includes('<td>1150</td><td>' + league['OPS+'] + '</td>'));
assert.ok(html().includes('Avg Bat'));
ctx.Front.command('f-ops-qualified');
assert.ok(!html().includes('Short Sample'));
assert.ok(!html().includes('1995 LAN'));
assert.ok(html().includes('2000 LAN'));
ctx.Front.command('f-stat-HR');
assert.ok(html().includes('生涯累積 · 全壘打') && !html().includes('不限打席'));
ctx.Front.command('f-stat-OPS+');
assert.ok(html().includes('生涯累積 · OPS+'));
assert.doesNotMatch(html(), /NaN|Infinity|undefined/);
for (const note of html().matchAll(/<p class="muted">([^<]*(?:OPS\+|1,004 打席)[^<]*)<\/p>/g)) {
  assert.doesNotMatch(I18n.translateText(note[1]), /[\u4e00-\u9fff]/);
}
assert.equal(JSON.stringify(world), snapshot);
console.log('PASS 9: Hall shortcut, OPS+ ranking, PA filters, translations and unchanged save');

// 10. A scoreless two-out stint after a trade changes both IP and the MLB career baseline.
const armsWorld = structuredClone(world);
const current = armsWorld.season;
const armLine = (O, ER) => ({ bat: { G: 0 }, pitch: pitchLine({ O, ER }), field: {} });
current.byTeam.NYA.stats[3] = armLine(2, 0);
for (const [id, name, outs, er] of [[8, 'At Minimum', 150, 24], [9, 'Almost Qualified', 149, 1], [10, 'No Runs', 151, 0]]) {
  current.byTeam.LAN.stats[id] = armLine(outs, er);
  armsWorld.ps.push({ id, name, r: 'P', pos: 'RP' });
  current.names[id] = name;
}
ctx.w = armsWorld;
const pitchingSnapshot = JSON.stringify(armsWorld);
const records = ctx.museum(armsWorld, TeamHall);
records.add(s1995);
records.add(current);
const clubAce = records.totals.get('LAN/3'), allAce = records.totals.get('all/3');
assert.equal(clubAce.O, 1140);
assert.equal(allAce.O, 1142);
const era95 = 27 * (54 + 258) / (540 + 1620 + 30);
const era00 = 27 * (80 + 360 + 24 + 1) / (600 + 1800 + 2 + 150 + 149 + 151);
assert.equal(clubAce['ERA+'], Math.round(100 * (540 * era95 + 600 * era00) / (27 * 134)));
assert.equal(allAce['ERA+'], Math.round(100 * (540 * era95 + 602 * era00) / (27 * 134)));
assert.equal(allAce['ERA+'], ctx.playerCareerMetrics(armsWorld.ps[1], 'P').career.rates['ERA+']);
assert.equal(records.lines.find(r => r.id === 3 && r.y === 1995)['ERA+'], aceEraPlus1995);
assert.equal(records.totals.get('LAN/10')['ERA+'], null);
assert.equal(records.totals.get('LAN/1')['ERA+'], null);
console.log('PASS 10: pitching records match weighted career ERA+ including a scoreless partial inning');

// 11. ERA+ qualifiers use outs, while the UI shows baseball innings. Keep PA filters independent.
assert.ok(ctx.HallUI.page().includes('[f-careerEra:生涯 ERA+ 紀錄榜]'));
ctx.Front.command('f-careerEra');
while (queue.length) await queue.shift()();
assert.ok(html().includes('生涯累積 · ERA+') && html().includes('單季紀錄 · 分隊計 · ERA+'));
assert.ok(html().includes('<th>IP</th><th>ERA+</th>'));
assert.ok(careerBoard().includes('<td>380.0</td><td>' + clubAce['ERA+'] + '</td>'));
assert.ok(!careerBoard().includes('At Minimum') && !html().includes('Almost Qualified'));
assert.ok(!html().split('單季紀錄 · 分隊計')[1].includes('At Minimum'));
ctx.Front.command('f-era-all');
assert.ok(seasonBoard().includes('<td>49.2</td>') && !careerBoard().includes('<td>49.2</td>'));
assert.ok(seasonBoard().indexOf('Almost Qualified') < seasonBoard().indexOf('Ace Arm'));
assert.ok(!html().includes('No Runs') && !html().includes('Zero ERA'));
ctx.Front.command('f-scope-all');
assert.ok(careerBoard().includes('<td>380.2</td><td>' + allAce['ERA+'] + '</td>'));
ctx.Front.command('f-stat-OPS+');
assert.ok(html().includes('生涯至少 1,004 打席') && !html().includes('不限局數'));
ctx.Front.command('f-stat-ERA+');
assert.ok(html().includes('Almost Qualified'));
ctx.Front.command('f-era-qualified');
assert.ok(!html().includes('Almost Qualified') && html().includes('超過 324 局'));
assert.doesNotMatch(html(), /NaN|Infinity|undefined/);
assert.equal(I18n.translateText('生涯 ERA+ 紀錄榜'), 'Career ERA+ Leaders');
assert.equal(JSON.stringify(armsWorld), pitchingSnapshot);
console.log('PASS 11: ERA+ shortcut, club/league rankings, 49.2 vs 50 IP, independent filters and save integrity');

// 12. Check fixed career cutoffs including the first out above each limit.
const limits = structuredClone(world);
limits.archive = {};
const testTeam = limits.season.byTeam.LAN;
testTeam.stats = {};
for (const [id, pa] of [[20, 1003], [21, 1004]]) {
  testTeam.stats[id] = { bat: batLine({ PA: pa, AB: pa - 40 }), pitch: { G: 0 }, field: {} };
  limits.ps.push({ id, name: 'Bat' + id, r: 'B' });
  limits.season.names[id] = 'Bat' + id;
}
for (const [id, outs] of [[22, 150], [23, 151], [24, 972], [25, 973]]) {
  testTeam.stats[id] = armLine(outs, 10);
  limits.ps.push({ id, name: 'Arm' + id, r: 'P' });
  limits.season.names[id] = 'Arm' + id;
}
ctx.w = limits;
ctx.Front.command('f-careerOps');
while (queue.length) await queue.shift()();
assert.ok(!careerBoard().includes('Bat20') && careerBoard().includes('Bat21'));
assert.ok(!careerBoard().includes('不限打席'));
ctx.Front.command('f-ops-all');
assert.ok(!careerBoard().includes('Bat20') && seasonBoard().includes('Bat20'));
ctx.Front.command('f-careerEra');
const careerArms = () => [...new Set(careerBoard().match(/Arm\d+/g) || [])].sort();
assert.deepEqual(careerArms(), ['Arm25']);
assert.ok(careerBoard().includes('324.1') && !careerBoard().includes('不限局數'));
const qualifiedSeason = seasonBoard();
ctx.Front.command('f-careerIP-short');
assert.deepEqual(careerArms(), ['Arm23', 'Arm24', 'Arm25']);
assert.ok(careerBoard().includes('50.1') && careerBoard().includes('324.0'));
assert.equal(seasonBoard(), qualifiedSeason);
ctx.Front.command('f-era-all');
assert.deepEqual(careerArms(), ['Arm23', 'Arm24', 'Arm25']);
assert.ok(seasonBoard().includes('Arm22'));
ctx.Front.command('f-scope-all');
assert.deepEqual(careerArms(), ['Arm23', 'Arm24', 'Arm25']);
ctx.Front.command('f-careerIP-full');
assert.deepEqual(careerArms(), ['Arm25']);
assert.equal(I18n.translateText('超過 324 局'), 'Over 324 IP');
assert.equal(I18n.translateText('超過 50 局'), 'Over 50 IP');
console.log('PASS 12: 1003/1004 PA, 50.0/50.1 and 324.0/324.1 IP, independent filters across both scopes');

// 13. When the strict list is empty, the alternate career control remains reachable.
ctx.w = structuredClone(limits);
delete ctx.w.season.byTeam.LAN.stats[25];
ctx.Front.command('f-careerEra');
while (queue.length) await queue.shift()();
assert.ok(careerBoard().includes('尚無符合門檻的球員。') && careerBoard().includes('f-careerIP-short'));
ctx.Front.command('f-careerIP-short');
assert.deepEqual(careerArms(), ['Arm23', 'Arm24']);
console.log('PASS 13: empty career leaderboard can switch to the over-50 IP filter');

// 14. Earned runs count even when a pitcher recorded no outs for one team.
const shortStint = structuredClone(s2000);
shortStint.byTeam.NYA.stats[3] = armLine(0, 4);
const correctERA = 27 * (80 + 360 + 4) / (600 + 1800);
assert.equal(ctx.mlbAvg6(shortStint).era, correctERA);
const testWorld = { ...world, season: shortStint, archive: {} };
ctx.w = testWorld;
const book = ctx.museum(testWorld, TeamHall);
book.add(shortStint);
const clubIndex = Math.round(100 * correctERA / (27 * 80 / 600));
const leagueIndex = Math.round(100 * correctERA / (27 * 84 / 600));
assert.equal(book.totals.get('LAN/3')['ERA+'], clubIndex);
assert.equal(book.totals.get('all/3')['ERA+'], leagueIndex);
assert.equal(ctx.playerCareerMetrics(testWorld.ps[1], 'P').career.rates['ERA+'], leagueIndex);
assert.ok(ctx.stats6Career('ALL', 'pitch').includes('>' + leagueIndex + '</span>'));
assert.equal(book.lines.find(r => r.id === 3 && r.t === 'NYA')['ERA+'], null);
console.log('PASS 14: league ERA includes earned runs from zero-out appearances across clubs');

// 15. The season controls must never disable the career minima.
ctx.Front.command('f-careerOps');
while (queue.length) await queue.shift()();
assert.ok(careerBoard().includes('1,004 打席') && !careerBoard().includes('不限打席'));
assert.ok(seasonBoard().includes('單季不限打席'));
ctx.Front.command('f-careerEra');
assert.ok(seasonBoard().includes('單季不限局數') && !careerBoard().includes('不限局數'));
for (const [choice, min] of [['full', 324], ['short', 50]]) {
  ctx.Front.command('f-careerIP-' + choice);
  assert.ok(careerBoard().includes('生涯至少投滿 ' + min + ' 局又 1 出局。'));
  assert.equal(careerBoard().includes('Ace Arm'), min === 50);
}
console.log('PASS 15: career thresholds remain visible and separate from single-season filters');
