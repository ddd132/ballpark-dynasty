import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = new URL('../docs/', import.meta.url).pathname;
const O = require(root + 'office.js');
const Amateur = require(root + 'amateur.js');
const International = require(root + 'international.js');
const league = require(root + 'data/league.json');
global.Season = require(root + 'season.js');

const d = {
 ...league,
 classes: {},
 players: league.counts.flatMap((_, i) => require(root + 'data/players-' + i + '.json'))
  .map(r => Array.isArray(r) ? Object.fromEntries(league.columns.map((k, i) => [k, r[i]])) : r)
};

const base = O.start(d);
const commit = (w, op, x = {}) => O.commit(w, d, { op, ...x });

// Helper to configure explicit 2017+ club tiers (cbt / standard / revenue) deterministically
function setupTiers2017(w, year, cbtTeams, revTeams) {
 w.phase = 'winter';
 w.year = w.season.year = w.recruit.year = year;
 const cbtSet = new Set(cbtTeams);
 const revSet = new Set(revTeams);
 // Clear existing payrolls so we have exact control over CBT vs non-CBT
 for (const p of w.ps) {
  if (p.t !== 'FA' && p.t !== 'RET') p.pay = 750000;
 }
 const teams = Object.keys(w.teams);
 for (const t of teams) {
  w.teams[t].dead = Array(10).fill(0);
  if (cbtSet.has(t)) {
   w.teams[t].budget = 280000000;
   w.teams[t].dead[0] = 260000000; // Above 2017-2026 CBT threshold
  } else if (revSet.has(t)) {
   w.teams[t].budget = 70000000;
   w.teams[t].dead[0] = 55000000;
  } else {
   w.teams[t].budget = 165000000;
   w.teams[t].dead[0] = 140000000;
  }
 }
}

// 1. 2012-2016 allows repeat QO; 2017+ enforces once-per-career
{
 const w = structuredClone(base);
 w.phase = 'winter';
 w.year = w.season.year = w.recruit.year = 2015;
 w.teams[w.me].budget = 2e8;
 const p = w.ps.find(q => q.s === 'F');
 Object.assign(p, { grade: 78, former: w.me, qoYear: 2015, qoUsed: true, sv: 1300 });
 assert.equal(O.N.qoEligible(w, p, w.me), true, '2015 should allow repeat QO');
 const after2015 = commit(w, 'qo', { id: p.id });
 assert.equal(O.by(after2015, p.id).qo, 2015, 'Repeat QO in 2015 should succeed');

 const w2017 = structuredClone(base);
 w2017.phase = 'winter';
 w2017.year = w2017.season.year = w2017.recruit.year = 2017;
 const p2 = w2017.ps.find(q => q.s === 'F');
 Object.assign(p2, { grade: 78, former: w2017.me, qoYear: 2017, qoUsed: true, sv: 1300 });
 assert.equal(O.N.qoEligible(w2017, p2, w2017.me), false, '2017+ must enforce once-per-career QO');
 assert.throws(() => commit(w2017, 'qo', { id: p2.id }), /不符合合格報價資格/);
 console.log('PASS 1: 2012-2016 allows repeat QO; 2017+ enforces once-per-career');
}

// 2. Opt-out / Player Option / Declined Team Option grants QO eligibility
{
 const w = structuredClone(base);
 w.phase = 'winter';
 w.year = w.season.year = w.recruit.year = 2021;
 const p = O.club(w).find(q => q.s === 'A');
 Object.assign(p, {
  sv: 1200, years: 2, pay: 5000000, grade: 75, qoEligibleYear: 2021, optionDue: true,
  terms: { years: 4, pay: 5000000, kind: 'team', start: 2019, later: 0, issuer: w.me, openMarket: true }
 });
 const declined = commit(w, 'option', { id: p.id, keep: false });
 const fa = O.by(declined, p.id);
 assert.equal(fa.s, 'F');
 assert.equal(fa.former, w.me);
 assert.equal(fa.qoYear, 2021, 'Declining team option on full-season eligible veteran preserves QO eligibility');
 assert.equal(O.N.qoEligible(declined, fa, w.me), true);

 const w2 = structuredClone(base);
 w2.phase = 'winter';
 w2.year = w2.season.year = w2.recruit.year = 2021;
 const optOut = O.club(w2).find(q => q.s === 'A');
 Object.assign(optOut, {
  sv: 1200, years: 2, pay: 1000000, grade: 78, qoEligibleYear: 2021,
  terms: { years: 2, pay: 1000000, kind: 'player', start: 2020, later: 0, issuer: w2.me, openMarket: true }
 });
 O.N.options(w2, optOut);
 assert.equal(optOut.s, 'F');
 assert.equal(optOut.qoYear, 2021, 'Player opting out into FA must remain eligible for QO');
 assert.equal(O.N.qoEligible(w2, optOut, w2.me), true);
 console.log('PASS 2: Opt-out and declined club option both preserve QO eligibility');
}

// 3. AI clubs issue QOs during winter settlement
{
 const w = structuredClone(base);
 w.phase = 'winter';
 w.year = w.season.year = w.recruit.year = 2019;
 const aiTeam = Object.keys(w.teams).find(t => t !== w.me);
 w.teams[aiTeam].budget = 5e8;
 const star = w.ps.find(q => q.s === 'F');
 Object.assign(star, { former: aiTeam, qoYear: 2019, qoUsed: false, sv: 1300, grade: 80, age: 27 });
 O.N.aiQualifyingOffers(w);
 assert.equal(star.qoUsed, true, 'AI club should offer QO to star FA');
 assert.equal(star.qo, 2019, 'Star FA should reject AI QO and carry QO tag on FA market');
 console.log('PASS 3: AI clubs issue QO to star FAs and attach QO tag on rejection');
}

// 4. 2012-2016 CBA: top-10 protection (Round 1 vs Round 2), comp picks after Round 1, $0 intl penalty
{
 const w = structuredClone(base);
 const order = Object.keys(w.teams);
 const top10Team = order[2];
 const contender = order[20];
 const formerA = order[12];
 const formerB = order[13];

 w.phase = 'winter';
 w.year = w.season.year = w.recruit.year = 2015;
 const fas = w.ps.filter(p => p.s === 'F').slice(0, 2);
 Object.assign(fas[0], { qo: 2015, former: formerA, t: contender, s: 'R' });
 Object.assign(fas[1], { qo: 2015, former: formerB, t: top10Team, s: 'R' });
 O.N.compensate(w, order);
 assert.deepEqual(w.exchange.picks, [formerA, formerB]);
 assert.deepEqual(w.exchange.forfeits, [
  { team: contender, round: 1 },
  { team: top10Team, round: 2 }
 ], '2012-2016: non-top-10 loses Round 1, top-10 loses Round 2');
 assert.deepEqual(w.exchange.intlPenalties, {}, '2012-2016 has no international bonus pool penalty');

 const slots2015 = Amateur.slots({ order, rounds: 5, comp: [formerA, formerB], forfeits: w.exchange.forfeits });
 const r1 = slots2015.filter(s => s.round === 1 && !s.comp);
 const comp = slots2015.filter(s => s.comp);
 const r2 = slots2015.filter(s => s.round === 2 && !s.comp);
 assert.equal(r1.length, order.length - 1);
 assert(!r1.some(s => s.team === contender));
 assert.deepEqual(comp.map(s => s.team), [formerA, formerB]);
 assert.equal(r2.length, order.length - 1);
 assert(!r2.some(s => s.team === top10Team));
 console.log('PASS 4: 2012-2016 QO rules (top-10 protection, 1st-round comp, $0 intl penalty) pass');
}

// 5. Real MLB 2017+ 3-Tier QO CBA Rules:
//    - Losing club comp round: Revenue-sharing + >=$50M -> Round 1 comp; Revenue-sharing + <$50M -> Round 2 comp;
//      Standard -> Round 2 comp; CBT payer -> Round 4 comp.
//    - Signing club forfeiture: CBT -> 2nd & 5th (+$1M intl; 2nd QO -> 3rd & 6th +$1M);
//      Standard -> 2nd (+$500K intl); Revenue-sharing -> 3rd ($0 intl). 1st round ALWAYS protected!
{
 const w = structuredClone(base);
 const order = Object.keys(w.teams);
 const cbtClub = 'LAN';
 const cbtFormer = 'NYA';
 const revClub1 = 'OAK';
 const revClub2 = 'PIT';
 const stdClub = 'ATL';
 const stdFormer = 'BOS';

 setupTiers2017(w, 2024, [cbtClub, cbtFormer], [revClub1, revClub2, 'KCA', 'MIN', 'CIN', 'CLE', 'ML4', 'FLO', 'SDN', 'MON', 'COL']);
 assert.equal(O.N.clubTier(w, cbtClub), 'cbt');
 assert.equal(O.N.clubTier(w, cbtFormer), 'cbt');
 assert.equal(O.N.clubTier(w, revClub1), 'revenue');
 assert.equal(O.N.clubTier(w, revClub2), 'revenue');
 assert.equal(O.N.clubTier(w, stdClub), 'standard');
 assert.equal(O.N.clubTier(w, stdFormer), 'standard');

 const fas = w.ps.filter(p => p.s === 'F').slice(0, 4);
 // FA 0: Revenue-sharing former club, signs $120M deal (>= $50M) with CBT club -> former gets Round 1 comp; CBT loses Rounds 2 & 5 + $1M intl
 Object.assign(fas[0], { qo: 2024, former: revClub1, t: cbtClub, s: 'R', ext: { years: 4, pay: 30000000 } });
 // FA 1: Revenue-sharing former club, signs $36M deal (< $50M) with Standard club -> former gets Round 2 comp; Standard loses Round 2 + $500K intl
 Object.assign(fas[1], { qo: 2024, former: revClub2, t: stdClub, s: 'R', ext: { years: 2, pay: 18000000 } });
 // FA 2: Standard former club, signs $150M deal with Revenue-sharing club -> former gets Round 2 comp; Revenue-sharing loses Round 3 + $0 intl
 Object.assign(fas[2], { qo: 2024, former: stdFormer, t: revClub1, s: 'R', ext: { years: 5, pay: 30000000 } });
 // FA 3: CBT former club, signs $100M deal with CBT club (2nd QO signing!) -> former gets Round 4 comp; CBT loses Rounds 3 & 6 + another $1M intl
 Object.assign(fas[3], { qo: 2024, former: cbtFormer, t: cbtClub, s: 'R', ext: { years: 4, pay: 25000000 } });

 O.N.compensate(w, order);

 assert.deepEqual(w.exchange.picks, [
  { team: revClub1, round: 1, tier: 'revenue' },
  { team: revClub2, round: 2, tier: 'revenue' },
  { team: stdFormer, round: 2, tier: 'standard' },
  { team: cbtFormer, round: 4, tier: 'cbt' },
 ], '2017+ comp rounds must match Revenue >=$50M (R1), Revenue <$50M (R2), Standard (R2), CBT (R4)');

 assert.deepEqual(w.exchange.forfeits, [
  { team: cbtClub, round: 2 },
  { team: cbtClub, round: 5 },
  { team: stdClub, round: 2 },
  { team: revClub1, round: 3 },
  { team: cbtClub, round: 3 },
  { team: cbtClub, round: 6 },
 ], '2017+ signing forfeitures must match CBT (2&5, then 3&6), Standard (2), Revenue-sharing (3)');

 assert.equal(w.exchange.intlPenalties[cbtClub], 2000000, 'CBT club signing 2 QO players forfeits $2M intl pool');
 assert.equal(w.exchange.intlPenalties[stdClub], 500000, 'Standard club signing 1 QO player forfeits $500K intl pool');
 assert.equal(w.exchange.intlPenalties[revClub1] || 0, 0, 'Revenue-sharing club forfeits $0 intl pool');

 // Verify Amateur.slots places comp picks after Rounds 1, 2, and 4, and preserves all Round 1 picks
 const slots = Amateur.slots({ order, rounds: 6, comp: w.exchange.picks, forfeits: w.exchange.forfeits });
 const r1Regular = slots.filter(s => s.round === 1 && !s.comp);
 const r1Comp = slots.filter(s => s.round === 1 && s.comp);
 const r2Comp = slots.filter(s => s.round === 2 && s.comp);
 const r4Comp = slots.filter(s => s.round === 4 && s.comp);
 assert.equal(r1Regular.length, order.length, '1st-round picks are ALWAYS protected in 2017+');
 assert.deepEqual(r1Comp.map(s => s.team), [revClub1], 'Only Revenue-sharing >=$50M sits in Round 1 comp');
 assert.deepEqual(r2Comp.map(s => s.team), [revClub2, stdFormer], 'Revenue <$50M & Standard sit in Round 2 comp');
 assert.deepEqual(r4Comp.map(s => s.team), [cbtFormer], 'CBT former club sits in Round 4 comp');
 assert(!slots.some(s => !s.comp && s.team === cbtClub && [2, 3, 5, 6].includes(s.round)), 'CBT club forfeited Rounds 2, 3, 5, 6');
 assert(!slots.some(s => !s.comp && s.team === stdClub && s.round === 2), 'Standard club forfeited Round 2');
 assert(!slots.some(s => !s.comp && s.team === revClub1 && s.round === 3), 'Revenue-sharing club forfeited Round 3');

 // Verify International.init actually deducts QO penalties from next year's international bonus pool
 const wNoPen = structuredClone(w);
 wNoPen.year = 2025; wNoPen.phase = 'season';
 Amateur.init(wNoPen, O.min, order, {});
 const wWithPen = structuredClone(w);
 wWithPen.year = 2025; wWithPen.phase = 'season';
 Amateur.init(wWithPen, O.min, order, w.exchange.intlPenalties);
 assert.equal(
  wNoPen.recruit.base[cbtClub] - wWithPen.recruit.base[cbtClub],
  2000000,
  'CBT club international bonus pool reduced by $2,000,000',
 );
 assert.equal(
  wNoPen.recruit.base[stdClub] - wWithPen.recruit.base[stdClub],
  500000,
  'Standard club international bonus pool reduced by $500,000',
 );
 assert.equal(
  wNoPen.recruit.base[revClub1] - wWithPen.recruit.base[revClub1],
  0,
  'Revenue-sharing club international bonus pool untouched',
 );
 console.log('PASS 5: Real MLB 2017+ 3-tier QO rules (comp rounds 1/2/4, forfeitures, $50M threshold, intl pool penalties) pass');
}

// 6. 1995-2011 Type A / Type B positional classification and arbitration offers
{
 const w = structuredClone(base);
 w.phase = 'winter';
 w.year = w.season.year = w.recruit.year = 2005;
 const sss = w.ps.filter(p => p.s === 'A' && p.pos === 'SS');
 assert(sss.length >= 10, 'Need enough SS players to classify top 20% and 40%');
 sss.forEach((p, i) => { p.sv = 1200; p.grade = 75 - i * 2; p.active = 150; });
 const elite = sss[0];
 const mid = sss[Math.ceil(sss.length * 0.25)];
 const low = sss[sss.length - 1];
 for (const p of [elite, mid, low]) {
  p.qoYear = 2005; p.qoEligibleYear = 2005; p.former = w.me; p.prevPay = 2000000; p.t = 'FA'; p.s = 'F';
 }
 O.N.classifyFreeAgents(w);
 assert.equal(elite.faType, 'A', 'Top 20% SS should be classified Type A');
 assert.equal(mid.faType, 'B', '21%-40% SS should be classified Type B');
 assert.equal(low.faType, undefined, 'Bottom 60% SS should not receive Type A/B status');
 assert.equal(O.N.qoEligible(w, elite, w.me), true);
 assert.equal(O.N.qoEligible(w, mid, w.me), true);
 assert.equal(O.N.qoEligible(w, low, w.me), false);

 w.teams[w.me].budget = 2e8;
 const offered = commit(w, 'qo', { id: elite.id });
 assert.equal(O.by(offered, elite.id).qo, 2005, 'Star Type A player should reject 1-year arbitration offer');
 assert.equal(O.by(offered, elite.id).qoOffered, 2005);
 console.log('PASS 6: 1995-2011 Type A/B classification and arbitration offers work accurately');
}

// 7. Type A transfers signing club's Round 1 (or Round 2 if top-15 protected) + 1st-round comp; Type B gives 1st-round comp with ZERO signing loss
{
 const w = structuredClone(base);
 w.phase = 'winter';
 w.year = w.season.year = w.recruit.year = 2008;
 const order = Object.keys(w.teams);
 const top15Club = order[5];
 const contender = order[22];
 const formerA1 = order[10];
 const formerA2 = order[11];
 const formerB = order[12];

 const fas = w.ps.filter(p => p.s === 'F').slice(0, 3);
 Object.assign(fas[0], { qo: 2008, faType: 'A', former: formerA1, t: contender, s: 'R' });
 Object.assign(fas[1], { qo: 2008, faType: 'A', former: formerA2, t: top15Club, s: 'R' });
 Object.assign(fas[2], { qo: 2008, faType: 'B', former: formerB, t: contender, s: 'R' });

 O.N.compensate(w, order);
 assert.deepEqual(w.exchange.picks, [formerA1, formerA2, formerB]);
 assert.deepEqual(w.exchange.forfeits, [
  { team: contender, round: 1, to: formerA1 },
  { team: top15Club, round: 2, to: formerA2 }
 ]);

 const slots = Amateur.slots({ order, rounds: 3, comp: w.exchange.picks, forfeits: w.exchange.forfeits });
 const r1 = slots.filter(s => s.round === 1 && !s.comp);
 const comp = slots.filter(s => s.comp);
 const r2 = slots.filter(s => s.round === 2 && !s.comp);

 assert.equal(r1.length, order.length);
 assert.equal(r1[22].team, formerA1);
 assert.equal(r1[22].from, contender);
 assert.equal(r2[5].team, formerA2);
 assert.equal(r2[5].from, top15Club);
 assert.deepEqual(comp.map(s => s.team), [formerA1, formerA2, formerB]);
 assert.equal(r2.filter(s => s.team === contender).length, 1);
 console.log('PASS 7: Type A transfers Round 1/2 pick + 1st-round comp; Type B gives 1st-round comp with zero signing penalty');
}
