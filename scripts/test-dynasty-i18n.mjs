import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const CJK_RE = /[\u4e00-\u9fff]/;

// 1. Verify Start Screen & Year Picker have ZERO gimmicky milestone labels
const progressSrc = fs.readFileSync(path.join(DOCS, 'progress.js'), 'utf8');
for (const banned of ['菜鳥年', '一朗', '普侯斯', '經典開局', '擴編元年', '縮水球季', 'QO 元年', '單季最終章']) {
  assert(!progressSrc.includes(banned), `docs/progress.js should not contain milestone caption "${banned}"`);
}
console.log('✓ Clean year selector verified (no milestone captions)');

// 2. Verify docs/index.html loads i18n.js and exposes #langToggle outside #controls
const html = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
assert(/<script[^>]+src="i18n\.js(?:\?v=[^"]+)?"/.test(html), 'index.html must load i18n.js');
assert(/id="langToggle"/.test(html), 'index.html must include #langToggle button');
const headerMatch = html.match(/<header[\s\S]*?<\/header>/);
assert(headerMatch, 'index.html must contain <header>');
const langIdx = headerMatch[0].indexOf('id="langToggle"');
const controlsIdx = headerMatch[0].indexOf('id="controls"');
assert(langIdx >= 0 && controlsIdx >= 0 && langIdx < controlsIdx, '#langToggle must sit outside #controls so it remains visible on Start Screen');
const loadInput = html.match(/<input[^>]+id="load"[^>]*>/);
assert(loadInput && !/\baccept=/i.test(loadInput[0]), '#load file input must omit accept attribute so iOS Files allows selecting .gm saves');
console.log('✓ index.html bilingual & iOS .gm file import wiring verified');

// 3. Verify I18n core engine & idiomatic English translations
const I18n = require(path.join(DOCS, 'i18n.js'));

const sampleChecks = [
  ['職棒王朝（1995–2026）｜總經理辦公室', 'Ballpark Dynasty (1995–2026) | GM Front Office'],
  ['開啟新王朝', 'Start New Dynasty'],
  ['繼續既有存檔', 'Continue Saved Dynasty'],
  ['— 請選擇球團 —', '— Select a Club —'],
  ['2001 年', '2001'],
  ['2019 年休季', '2019 Offseason'],
  ['2026 王朝完結', '2026 Dynasty Complete'],
  ['98 勝 64 敗', '98W–64L'],
  ['美東', 'AL East'],
  ['國西', 'NL West'],
  ['豪華稅超線球團（CBT）', 'CBT Luxury-Tax Payer'],
  ['營收分潤受領球團', 'Revenue-Sharing Club'],
  ['首輪補償籤（≥$50M）或次輪補償籤（<$50M）', 'Comp Rd A (≥$50M) or Comp Rd B (<$50M)'],
  ['60 天 IL', '60-Day IL'],
  ['結算並進入 2026 球季', 'Finalize & Enter 2026 Season'],
  ['結算 2026 球季並完結王朝', 'Finalize 2026 & Conclude Dynasty'],
  ['已拒絕 LAN 合格報價 · 簽約將失第 2 輪選秀權＋扣國際額度 $500K', 'Rejected LAN QO · Signing forfeits Round 2 pick + Intl Pool −$500K'],
  ['先發 Shohei Ohtani', 'Starter Shohei Ohtani'],
  ['本場 Aaron Judge', 'Game Aaron Judge'],
  ['從提案移除 Juan Soto', 'Remove Juan Soto from proposal'],
];

for (const [src, expected] of sampleChecks) {
  const got = I18n.translateText(src);
  assert.strictEqual(got, expected, `Expected "${src}" => "${expected}", got "${got}"`);
  assert(!CJK_RE.test(got), `Translated output still contains CJK: "${got}"`);
}
console.log(`✓ ${sampleChecks.length} key bilingual translations verified`);

// 4. Verify >= 99% DOM text/attribute coverage across ALL non-tutorial docs files
function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'data' || e.name === 'fonts' || e.name === 'assets') continue;
      out = out.concat(walk(p));
    } else if (/\.(js|html)$/.test(e.name) && e.name !== 'i18n.js' && e.name !== 'tutorial.js') {
      out.push(p);
    }
  }
  return out;
}

function extractDomNodes(str) {
  const nodes = [];
  const attrRe = /(?:aria-label|placeholder|title)=(["'])([^"']*)\1/g;
  let am;
  while ((am = attrRe.exec(str)) !== null) {
    if (CJK_RE.test(am[2])) nodes.push(am[2].trim());
  }
  const stripped = str.replace(/^[^<]*>/, '').replace(/<[^>]*$/, '').split(/<[^>]+>/);
  for (const seg of stripped) {
    const s = seg.trim();
    if (s && CJK_RE.test(s)) nodes.push(s);
  }
  return nodes;
}

const files = walk(DOCS);
const allSegs = new Set();
const strRe = /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
for (const f of files) {
  const txt = fs.readFileSync(f, 'utf8');
  const clean = txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
  if (f.endsWith('.html')) {
    for (const s of extractDomNodes(clean)) allSegs.add(s);
  } else {
    let m;
    while ((m = strRe.exec(clean)) !== null) {
      for (const s of extractDomNodes(m[2])) allSegs.add(s);
    }
  }
}
const allowedExceptions = new Set(['EN / 中文', '美', '以', '向']);
let cleanCount = 0;
const leftovers = [];
for (const s of allSegs) {
  if (allowedExceptions.has(s) || /^" aria-label="/.test(s) || /（<\$50M|（$/.test(s)) {
    cleanCount++;
    continue;
  }
  const out = I18n.translateText(s);
  if (!CJK_RE.test(out)) cleanCount++;
  else leftovers.push([s, out]);
}
const pct = (cleanCount / allSegs.size) * 100;
assert(pct >= 99.0, `Expected >= 99% DOM i18n coverage, got ${pct.toFixed(2)}% (leftovers: ${JSON.stringify(leftovers.slice(0, 10))})`);
console.log(`✓ Full-codebase DOM i18n coverage: ${cleanCount}/${allSegs.size} (${pct.toFixed(2)}%)`);

// 5. Verify native English DynastyTutorial (all 5 tabs + onboarding checklist = 0 CJK chars)
function loadTutorial(lang) {
  const store = new Map();
  const ctx = {
    module: { exports: {} },
    I18n: { isEn: () => lang === 'en', lang: () => lang },
    Office: {
      info: () => ({ n: 26 }),
      club: () => [{ focusTeam: null }],
    },
    view: 'roster',
    esc: (s) => String(s),
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    console,
  };
  vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'tutorial.js'), 'utf8'), ctx);
  return ctx.module.exports;
}

const tutEn = loadTutorial('en');
const tutZh = loadTutorial('zh');
assert.strictEqual(tutEn.TABS_EN.length, 5, 'English tutorial must have 5 tabs');
for (const [id, label] of tutEn.TABS_EN) {
  assert(!CJK_RE.test(label), `English tab label "${label}" must not contain CJK`);
  const body = tutEn.tabContent(id);
  assert(!CJK_RE.test(body), `English tutorial tab "${id}" must not contain CJK`);
  assert(body.length > 500, `English tutorial tab "${id}" content unexpectedly short`);
}
const rulesEn = tutEn.tabContent('rules');
for (const term of ['Revenue-Sharing', 'Standard Club', 'CBT Luxury-Tax Payer', '$50M', 'Comp Round A', '$500,000', '$1,000,000', 'Rule 5']) {
  assert(rulesEn.includes(term), `English rules tab missing key MLB term "${term}"`);
}
const sampleWorld = { year: 2026, startYear: 2026, day: 0, phase: 'season', me: 'LAN', teams: { LAN: {} } };
const enSteps = tutEn.checklist(sampleWorld);
assert.strictEqual(enSteps.length, 5);
for (const step of enSteps) {
  assert(!CJK_RE.test(step.title + step.desc + step.label), `English checklist step contains CJK: ${JSON.stringify(step)}`);
}
const zhSteps = tutZh.checklist(sampleWorld);
assert(CJK_RE.test(zhSteps[0].title), 'Chinese checklist must remain in Traditional Chinese');
console.log('✓ Native English 5-tab Playbook & Onboarding Checklist verified (0 CJK)');

// 6. Verify lossless EN <-> ZH DOM toggling on simulated DOM nodes
function makeTextNode(val) {
  return { nodeType: 3, nodeValue: val, parentElement: { tagName: 'SPAN' } };
}
function makeElem(id, attrs, children) {
  const attrMap = new Map(Object.entries(attrs || {}));
  const el = {
    nodeType: 1,
    id: id || '',
    firstChild: children?.[0] || null,
    nextSibling: null,
    classList: { contains: () => false },
    addEventListener: () => {},
    hasAttribute: (k) => attrMap.has(k),
    getAttribute: (k) => attrMap.get(k),
    setAttribute: (k, v) => attrMap.set(k, v),
  };
  for (let i = 0; i < (children?.length || 0) - 1; i++) children[i].nextSibling = children[i + 1];
  return el;
}
const domStore = new Map();
const t1 = makeTextNode('開啟新王朝');
const t2 = makeTextNode('2019 年休季');
const inp = makeElem('q', { placeholder: '搜尋姓名或 ID', 'aria-label': '合約篩選' }, []);
const toggleBtn = makeElem('langToggle', {}, [makeTextNode('EN / 中文')]);
const body = makeElem('body', {}, [t1, t2, inp, toggleBtn]);
const domCtx = {
  module: { exports: {} },
  localStorage: {
    getItem: (k) => (domStore.has(k) ? domStore.get(k) : null),
    setItem: (k, v) => domStore.set(k, String(v)),
  },
  document: {
    readyState: 'complete',
    documentElement: { lang: 'zh-Hant' },
    title: '',
    body,
    getElementById: (id) => (id === 'langToggle' ? toggleBtn : null),
    querySelector: () => null,
    addEventListener: () => {},
  },
  MutationObserver: class {
    observe() {}
  },
  console,
};
vm.runInNewContext(fs.readFileSync(path.join(DOCS, 'i18n.js'), 'utf8'), domCtx);
const I = domCtx.module.exports;
assert.strictEqual(I.lang(), 'zh');
I.setLang('en');
assert.strictEqual(I.lang(), 'en');
assert.strictEqual(t1.nodeValue, 'Start New Dynasty');
assert.strictEqual(t2.nodeValue, '2019 Offseason');
assert.strictEqual(inp.getAttribute('placeholder'), 'Search name or ID');
assert.strictEqual(inp.getAttribute('aria-label'), 'Contract Filter');
assert.strictEqual(domCtx.document.documentElement.lang, 'en');
// Dynamic text update in English mode
t2.nodeValue = '2026 王朝完結';
I.apply(body);
assert.strictEqual(t2.nodeValue, '2026 Dynasty Complete');
// Switch back to Chinese -> lossless restoration!
I.setLang('zh');
assert.strictEqual(I.lang(), 'zh');
assert.strictEqual(t1.nodeValue, '開啟新王朝');
assert.strictEqual(t2.nodeValue, '2026 王朝完結');
assert.strictEqual(inp.getAttribute('placeholder'), '搜尋姓名或 ID');
assert.strictEqual(inp.getAttribute('aria-label'), '合約篩選');
assert.strictEqual(domCtx.document.documentElement.lang, 'zh-Hant');
console.log('✓ Lossless EN ⇄ ZH DOM & attribute toggle verified');
console.log('ALL I18N & CLEAN YEAR PICKER TESTS PASSED!');
