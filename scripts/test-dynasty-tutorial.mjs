import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");

// 1. Verify Tutorial module structure, CSP safety (no inline onclick), and dynamic onboarding state tracking
{
  const Office = require(path.join(PUBLIC, "office.js"));
  const league = require(path.join(PUBLIC, "data/league.json"));
  const d = {
    ...league,
    players: league.counts
      .flatMap((_, i) => require(path.join(PUBLIC, `data/players-${i}.json`)))
      .map(r => (Array.isArray(r) ? Object.fromEntries(league.columns.map((k, j) => [k, r[j]])) : r)),
  };
  globalThis.Season = await import(path.join(PUBLIC, "season.js"));
  globalThis.Office = Office;
  globalThis.view = "roster";
  globalThis.esc = x => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

  const Tutorial = require(path.join(PUBLIC, "tutorial.js"));
  assert.equal(Tutorial.TABS.length, 5, "Expected 5 structured tutorial tabs");
  for (const [id, label] of Tutorial.TABS) {
    const html = Tutorial.tabContent(id);
    assert.ok(html.length > 300, `Expected rich tutorial content for tab ${id} (${label})`);
    assert.ok(!/\bonclick\s*=/i.test(html), `Inline onclick handler violates strict CSP in tab ${id}`);
  }
  const refHtml = Tutorial.tabContent("reference");
  assert.ok(refHtml.includes("CC BY-SA 3.0") && refHtml.includes("非商業"), "Reference tab must include disclaimer & CC attribution");

  const w = Office.start(d, "LAN", 28);
  const day0 = Tutorial.checklist(w);
  assert.equal(day0.length, 5);
  assert.equal(day0.find(s => s.id === "trim").done, false, "1995 Opening Day (28 men) trim step should start incomplete");
  assert.equal(day0.find(s => s.id === "advance").done, false, "Day 0 advance step should start incomplete");

  const trimmed = Office.commit(w, d, { op: "trim" });
  assert.equal(Tutorial.checklist(trimmed).find(s => s.id === "trim").done, true, "Trim step should auto-complete at <= 25 active players");

  console.log("PASS tutorial 5-tab structure, strict CSP compliance, and live onboarding progress tracking");
}

// 2. Verify standalone IP/copyright & privacy hygiene across public/
{
  const forbiddenPatterns = [
    { name: "MLB photo CDN hotlink", re: /img\.mlbstatic\.com/i },
    { name: "MLB live API fetch", re: /statsapi\.mlb\.com/i },
    { name: "Official team logo PNG", re: /assets\/teams\//i },
    { name: "Parent site link", re: /draft-game\.html|\.\.\/draft\//i },
    { name: "Local personal path", re: /\/Users\/|\/home\/antigravity|C:\\Users\\/i },
    { name: "Personal email", re: /@gmail\.com|@icloud\.com/i },
  ];

  function walk(dir) {
    const out = [];
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) out.push(...walk(full));
      else if (/\.(?:html|js|css|json|webmanifest)$/.test(entry)) out.push(full);
    }
    return out;
  }

  const checkedFiles = walk(PUBLIC);
  for (const file of checkedFiles) {
    const rel = path.relative(PUBLIC, file);
    if (rel.startsWith("data/") && rel.endsWith(".json")) continue;
    const text = readFileSync(file, "utf8");
    for (const { name, re } of forbiddenPatterns) {
      assert.ok(!re.test(text), `Privacy/IP violation (${name}) found in public/${rel}`);
    }
  }

  const syncReport = JSON.parse(
    execFileSync("python3", ["scripts/sync-asset-versions.py", "--check", "--json"], { cwd: ROOT, encoding: "utf8" })
  );
  assert.deepEqual(syncReport.missing_refs, [], "Zero broken asset references allowed");
  assert.deepEqual(syncReport.duplicate_module_versions, {}, "Zero split ES module versions allowed");
  console.log(`PASS standalone IP/privacy hygiene (${checkedFiles.length} files audited, 0 external leaks, ${syncReport.total_versioned_assets} assets unified)`);
}
