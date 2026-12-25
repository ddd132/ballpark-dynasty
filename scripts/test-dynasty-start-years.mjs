import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = new URL('../docs/', import.meta.url).pathname;
const O = require(root + 'office.js');
const Amateur = require(root + 'amateur.js');
const league = require(root + 'data/league.json');
global.Season = require(root + 'season.js');

const d = {
  ...league,
  intake: {},
  classes: {},
  starts: {},
  players: league.counts
    .flatMap((_, i) => require(root + 'data/players-' + i + '.json'))
    .map((r) => (Array.isArray(r) ? Object.fromEntries(league.columns.map((k, i) => [k, r[i]])) : r)),
};

function loadSnap(y) {
  if (y === 1995) return null;
  return require(root + 'data/starts/start-' + y + '.json');
}

function loadClass(y) {
  const first = y - ((y - 1995) % 2);
  Object.assign(d.classes, require(root + 'data/class-' + first + '.json'));
}

// 1. Validate starting from landmark years across 1995-2026 (28 vs 30 teams, era names, calibrated stars, simulating games)
const checks = [
  { year: 1995, team: 'LAN', teamsN: 28, expectName: { CAL: 'California Angels', MON: 'Montreal Expos' } },
  { year: 1996, team: 'NYA', teamsN: 28, expectName: { MON: 'Montreal Expos' } },
  { year: 1998, team: 'ARI', teamsN: 30, expectName: { TBA: 'Tampa Bay Devil Rays', CAL: 'Anaheim Angels' } },
  { year: 2001, team: 'SEA', teamsN: 30, star: [400085, 'Ichiro Suzuki', 'SEA'] },
  { year: 2012, team: 'FLO', teamsN: 30, expectName: { FLO: 'Miami Marlins', MON: 'Washington Nationals', TBA: 'Tampa Bay Rays' } },
  { year: 2017, team: 'HOU', teamsN: 30, expectName: { CAL: 'Los Angeles Angels' } },
  { year: 2020, team: 'LAN', teamsN: 30 },
  { year: 2025, team: 'OAK', teamsN: 30, expectName: { OAK: 'Athletics', CLE: 'Cleveland Guardians' } },
  { year: 2026, team: 'LAN', teamsN: 30, star: [660271, 'Shohei Ohtani', 'LAN'] },
];

for (const c of checks) {
  const snap = loadSnap(c.year);
  let w = O.start(d, c.team, 28, c.year, snap);
  assert.equal(w.year, c.year);
  assert.equal(w.startYear, c.year);
  assert.equal(Object.keys(w.teams).length, c.teamsN, `${c.year} should have ${c.teamsN} teams`);
  O.validate(w);
  if (c.expectName) {
    for (const [k, name] of Object.entries(c.expectName)) {
      assert.equal(w.teams[k].name, name, `${c.year} ${k} should be named ${name}`);
    }
  }
  if (c.star) {
    const [pid, pname, club] = c.star;
    const p = O.by(w, pid);
    assert(p, `${c.year} must include ${pname}`);
    assert.equal(p.t, club, `${c.year} ${pname} must start on ${club}`);
    assert(p.grade >= 55, `${c.year} ${pname} must have calibrated MLB rating (got ${p.grade})`);
  }
  // Simulate 7 days cleanly in every landmark start year
  w = O.commit(w, d, { op: 'clock', days: 7 });
  assert.equal(w.day, 7, `${c.year} should advance 7 days cleanly`);
  assert(w.season.results.length > 0, `${c.year} should record simulated games`);
  O.validate(w);
}
console.log(`PASS 1: All ${checks.length} landmark start years (1995-2026) initialize, calibrate stars, and simulate cleanly`);

// 2. End-to-end 2026 season -> postseason -> Dynasty Finale hard conclusion (blocks 2027)
{
  loadClass(2025);
  loadClass(2026);
  const snap26 = loadSnap(2026);
  let w = O.start(d, 'LAN', 28, 2026, snap26);
  assert.equal(O.by(w, 660271).t, 'LAN');
  assert.equal(O.by(w, 592450).t, 'NYA');
  assert.equal(O.by(w, 665742).t, 'NYN');
  assert.equal(O.by(w, 694973).t, 'PIT');

  let guard = 0;
  while (w.phase === 'season' && guard++ < 40) {
    const gate = Amateur.gate(w);
    if (gate) {
      w = O.commit(w, d, { op: 'amateur', action: { market: gate, op: 'auto' } });
      continue;
    }
    const pendingDfa = O.club(w).find((p) => p.s === 'D' && (w.day >= p.due || w.day + 1 >= O.rules(w.year).len));
    if (pendingDfa) {
      w = O.commit(w, d, { op: 'waive', id: pendingDfa.id, consent: true });
      continue;
    }
    const info = O.info(w);
    const il60 = O.club(w).filter((p) => p.s === 'I' && p.ilType === 60).length;
    if (w.day + 1 >= O.rules(w.year).len && info.n40 + il60 > 40) {
      const cut = O.club(w).find((p) => p.s === 'R' && !p.r5);
      if (cut) {
        w = O.commit(w, d, { op: 'direct', id: cut.id, consent: true });
        continue;
      }
    }
    if (info.n > info.limit) {
      w = O.commit(w, d, { op: 'trim' });
      continue;
    }
    w = O.commit(w, d, { op: 'clock', days: 30 });
  }
  assert.equal(w.phase, 'postseason', '2026 regular season should reach postseason');
  w = O.commit(w, d, { op: 'playoffs', scope: 'all' });
  assert(w.season.post.winner, '2026 World Series should crown a champion');

  // Click into offseason -> concludes dynasty cleanly instead of entering 2027!
  w = O.commit(w, d, { op: 'offseason' });
  assert.equal(w.phase, 'complete', '2026 offseason trigger must conclude dynasty with phase=complete');
  assert.equal(w.endedYear, 2026);
  assert.equal(w.dismissed, false);
  assert.equal(w.devReport?.year, 2026, 'Final 2026 dev report should be generated');
  assert(w.season.honors && Object.keys(w.season.honors).length > 0, '2026 awards must be finalized');
  O.validate(w);

  // Advancing to 2027 or mutating roster must be blocked
  assert.throws(() => O.commit(w, d, { op: 'next' }), /完結/);
  assert.throws(() => O.commit(w, d, { op: 'clock', days: 1 }), /完結/);

  // Reloading/migrating completed save must remain valid and complete
  const migrated = O.migrate(structuredClone(w), true, d.model);
  assert.equal(migrated.phase, 'complete');
  O.validate(migrated);
  console.log('PASS 2: 2026 full season -> postseason -> Dynasty Finale concludes cleanly and blocks 2027');
}
