#!/usr/bin/env python3
"""Build compact 1996-2026 historical starting-year snapshots for Ballpark Dynasty.

Reads:
  - docs/data/{league,talent,ranks,players-*,intake-*,class-*}.json
  - ../mlb-roster-directory/docs/history-archive.json.gz
  - ../mlb-roster-directory/docs/standings-archive.json.gz
  - ../mlb-roster-directory/docs/data/rosters.json
  - ../mlb-roster-directory/docs/data/minor-league-rosters.json

Writes:
  - docs/data/starts/start-<year>.json for year in 1996..2026

Zero external images/logos/URLs are included — pure factual roster metadata only.
"""

from __future__ import annotations

import glob
import gzip
import json
import os
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "docs" / "data"
OUT_DIR = DATA_DIR / "starts"
MLB_DOCS = ROOT.parent / "mlb-roster-directory" / "docs"

ABBR_TO_DYN = {
    "ANA": "CAL", "LAA": "CAL", "CAL": "CAL",
    "ARI": "ARI", "AZ": "ARI",
    "ATH": "OAK", "OAK": "OAK",
    "ATL": "ATL", "BAL": "BAL", "BOS": "BOS",
    "CHC": "CHN", "CHN": "CHN",
    "CHW": "CHA", "CWS": "CHA", "CHA": "CHA",
    "CIN": "CIN", "CLE": "CLE", "COL": "COL", "DET": "DET",
    "FLA": "FLO", "MIA": "FLO", "FLO": "FLO",
    "HOU": "HOU",
    "KCR": "KCA", "KC": "KCA", "KCA": "KCA",
    "LAD": "LAN", "LAN": "LAN",
    "MIL": "ML4", "ML4": "ML4",
    "MIN": "MIN",
    "MON": "MON", "WSN": "MON", "WSH": "MON",
    "NYM": "NYN", "NYN": "NYN",
    "NYY": "NYA", "NYA": "NYA",
    "PHI": "PHI", "PIT": "PIT",
    "SDP": "SDN", "SD": "SDN", "SDN": "SDN",
    "SEA": "SEA",
    "SFG": "SFN", "SF": "SFN", "SFN": "SFN",
    "STL": "SLN", "SLN": "SLN",
    "TBD": "TBA", "TB": "TBA", "TBA": "TBA",
    "TEX": "TEX", "TOR": "TOR",
}

LEVEL_MAP_STR = {"Rk": 1, "A-": 2, "A": 3, "A+": 4, "AA": 5, "AAA": 6, "MLB": 7}
MILB_LEVEL_ID = {11: 6, 12: 5, 13: 4, 14: 3, 15: 2, 16: 1}
VALID_POS = {"P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "OF", "DH", "SP/DH"}
POSADA_ID = 120691
OHTANI_ID = 660271

COLS = ["pid", "name", "org", "role", "pos", "age", "level", "sv", "start", "opt", "starts", "basis"]


def norm_pos(raw_pos: str | None, role_hint: str | None = None) -> tuple[str, str]:
    p = (raw_pos or "").strip().upper()
    if p in ("SP", "RP", "CL", "LHP", "RHP", "P"):
        return "P", "P"
    if p in ("TWP", "SP/DH"):
        return "P", "SP/DH"
    if p in ("PH", "PR", "—", "", "?", "IF", "UT", "UTIL"):
        if role_hint == "P":
            return "P", "P"
        return "B", "OF" if p in ("", "?", "—") else "2B"
    if p in VALID_POS:
        return ("P" if p in ("P", "SP/DH") else "B"), p
    return ("P", "P") if role_hint == "P" else ("B", "OF")


def parse_year(date_str: str | None) -> int | None:
    if not date_str or len(date_str) < 4:
        return None
    try:
        return int(date_str[:4])
    except ValueError:
        return None


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    league = json.loads((DATA_DIR / "league.json").read_text(encoding="utf-8"))
    base_teams_28 = sorted(league["teams"].keys())
    all_teams_30 = sorted(set(base_teams_28) | {"ARI", "TBA"})
    p_cols = league["columns"]

    talent = json.loads((DATA_DIR / "talent.json").read_text(encoding="utf-8"))
    peaks = talent["peaks"]
    ranks_raw = json.loads((DATA_DIR / "ranks.json").read_text(encoding="utf-8"))
    # Build lookup of best BA rank by pid for a given year
    ranks_by_year: dict[int, dict[int, int]] = defaultdict(dict)
    for yr_s, entries in ranks_raw.items():
        if not yr_s.isdigit():
            continue
        yr = int(yr_s)
        if isinstance(entries, list):
            for idx, item in enumerate(entries, 1):
                pid = item[0] if isinstance(item, list) else int(item)
                ranks_by_year[yr][int(pid)] = idx
        elif isinstance(entries, dict):
            for pid_s, rk in entries.items():
                if str(pid_s).isdigit():
                    ranks_by_year[yr][int(pid_s)] = int(rk)

    # Master player metadata (birth_year, name, pos, role, start_year, starts_rate)
    bio: dict[int, dict] = {}

    def merge_bio(pid: int, name: str | None = None, birth_year: int | None = None,
                  pos: str | None = None, role: str | None = None,
                  start_year: int | None = None, starts: float | None = None,
                  org1995: str | None = None, level1995: int | None = None) -> None:
        rec = bio.get(pid)
        if rec is None:
            rec = {
                "name": name or f"Player {pid}",
                "birth_year": birth_year,
                "pos": pos,
                "role": role,
                "start": start_year,
                "starts": starts,
                "org1995": org1995,
                "level1995": level1995,
            }
            bio[pid] = rec
            return
        if name and (not rec["name"] or rec["name"].startswith("Player ")):
            rec["name"] = name
        if birth_year and not rec["birth_year"]:
            rec["birth_year"] = birth_year
        if pos and pos not in ("?", "—", "") and (not rec["pos"] or rec["pos"] in ("?", "OF")):
            rec["pos"] = pos
        if role and not rec["role"]:
            rec["role"] = role
        if start_year and (rec["start"] is None or start_year < rec["start"]):
            rec["start"] = start_year
        if starts is not None and rec["starts"] is None:
            rec["starts"] = starts

    # 1. Load 1995 base players
    players_1995 = []
    for path in sorted(glob.glob(str(DATA_DIR / "players-*.json"))):
        for row in json.loads(Path(path).read_text(encoding="utf-8")):
            d = dict(zip(p_cols, row)) if isinstance(row, list) else row
            pid = int(d["pid"])
            # In players-0..3, age is 1994 season age (office.js does age + 1 for 1995)
            birth_y = 1994 - int(d["age"])
            merge_bio(
                pid,
                name=d["name"],
                birth_year=birth_y,
                pos=d["pos"],
                role=d["role"],
                start_year=int(d["start"]),
                starts=float(d["starts"] or 0),
                org1995=d["org"],
                level1995=int(d["level"] or 1),
            )
            players_1995.append(d)

    # 2. Load intake files (1995..2026)
    intake_by_year: dict[int, list[tuple[int, str, str, int, str, int]]] = defaultdict(list)
    for path in sorted(glob.glob(str(DATA_DIR / "intake-*.json"))):
        blob = json.loads(Path(path).read_text(encoding="utf-8"))
        for yr_s, rows in blob.items():
            yr = int(yr_s)
            for r in rows:
                pid, name, org, age, pos, lv_s = int(r[0]), r[1], ABBR_TO_DYN.get(r[2], r[2]), int(r[3]), r[4], r[5]
                lv = LEVEL_MAP_STR.get(lv_s, 2)
                role, pos_c = norm_pos(pos, "P" if f"{pid}P" in peaks and f"{pid}B" not in peaks else None)
                merge_bio(pid, name=name, birth_year=yr - age, pos=pos_c, role=role, start_year=yr)
                intake_by_year[yr].append((pid, name, org, age, pos_c, lv))

    # 3. Load class files (draft + intl, 1995..2026)
    for path in sorted(glob.glob(str(DATA_DIR / "class-*.json"))):
        blob = json.loads(Path(path).read_text(encoding="utf-8"))
        for yr_s, pair in blob.items():
            yr = int(yr_s)
            for bucket in pair:
                for r in bucket:
                    pid, name, age, pos = int(r[0]), r[1], int(r[2] or 19), r[3]
                    role, pos_c = norm_pos(pos, "P" if f"{pid}P" in peaks and f"{pid}B" not in peaks else None)
                    merge_bio(pid, name=name, birth_year=yr - age, pos=pos_c, role=role, start_year=yr)

    # 4. Load history-archive.json.gz (1871..2025)
    with gzip.open(MLB_DOCS / "history-archive.json.gz", "rt", encoding="utf-8") as f:
        hist = json.load(f)
    hist_positions = hist["positions"]
    hist_players = hist["players"]

    # Index MLB appearances by year & player career timeline
    mlb_seasons_of: dict[int, list[int]] = defaultdict(list)
    debut_club_of: dict[int, tuple[int, str, str]] = {}  # pid -> (debut_year, club, pos)
    season_rosters: dict[int, dict[str, list[tuple[int, str, str, int]]]] = {}  # yr -> team -> [(pid, name, pos, stint)]
    season_seen_pids: dict[int, set[int]] = {}

    for yr_s, team_list in hist["seasons"].items():
        yr = int(yr_s)
        per_player_first: dict[int, tuple[int, str, str, str]] = {}  # pid -> (stint, club, name, pos)
        for _tkey, _tname, _lg, abbr, roster in team_list:
            club = ABBR_TO_DYN.get(abbr, abbr)
            for pidx, pos_i, stint in roster:
                hp = hist_players[pidx]
                mlbam = hp[2]
                if not mlbam:
                    continue
                pid = int(mlbam)
                pname = hp[1]
                pos_raw = hist_positions[pos_i] if 0 <= pos_i < len(hist_positions) else "OF"
                prev = per_player_first.get(pid)
                if prev is None or stint < prev[0]:
                    per_player_first[pid] = (stint, club, pname, pos_raw)
        if yr >= 1871:
            for pid, (stint, club, pname, pos_raw) in per_player_first.items():
                mlb_seasons_of[pid].append(yr)
                if pid not in debut_club_of or yr < debut_club_of[pid][0]:
                    debut_club_of[pid] = (yr, club, pos_raw)
                if yr >= 1995:
                    role, pos_c = norm_pos(pos_raw)
                    merge_bio(pid, name=pname, pos=pos_c, role=role)
        if 1995 <= yr <= 2025:
            by_team: dict[str, list[tuple[int, str, str, int]]] = defaultdict(list)
            for pid, (stint, club, pname, pos_raw) in per_player_first.items():
                by_team[club].append((pid, pname, pos_raw, stint))
            season_rosters[yr] = by_team
            season_seen_pids[yr] = set(per_player_first.keys())

    for pid in mlb_seasons_of:
        mlb_seasons_of[pid].sort()

    # 5. Load 2026 rosters.json & minor-league-rosters.json
    rosters26 = json.loads((MLB_DOCS / "data" / "rosters.json").read_text(encoding="utf-8"))
    org_id_to_dyn: dict[int, str] = {}
    mlb_2026_by_team: dict[str, list[dict]] = defaultdict(list)
    mlb_2026_pids: set[int] = set()
    for t in rosters26["teams"]:
        club = ABBR_TO_DYN[t["abbr"]]
        org_id_to_dyn[int(t["id"])] = club
        for pl in t["players"]:
            pid = int(pl["id"])
            mlb_2026_pids.add(pid)
            byr = parse_year(pl.get("birthDate"))
            dyr = parse_year(pl.get("debutDate"))
            draft_yr = pl.get("draftYear")
            role, pos_c = norm_pos(pl.get("position"), "P" if pl.get("positionGroup") == "pitcher" else "B")
            merge_bio(
                pid,
                name=pl["name"],
                birth_year=byr or (2026 - int(pl.get("age") or 26)),
                pos=pos_c,
                role=role,
                start_year=int(draft_yr) if draft_yr else (dyr - 2 if dyr else None),
            )
            mlb_2026_by_team[club].append(pl)

    minors26 = json.loads((MLB_DOCS / "data" / "minor-league-rosters.json").read_text(encoding="utf-8"))
    farm_2026_by_team: dict[str, list[tuple[int, str, str, int]]] = defaultdict(list)
    seen_m26: set[int] = set()
    for aff in minors26["affiliates"]:
        club = org_id_to_dyn.get(int(aff["orgId"]))
        if not club:
            continue
        lv = MILB_LEVEL_ID.get(int(aff.get("level") or 14), 3)
        for pl in aff.get("players", []):
            pid = int(pl["id"])
            if pid in mlb_2026_pids or pid in seen_m26:
                continue
            seen_m26.add(pid)
            role, pos_c = norm_pos(pl.get("position"))
            merge_bio(pid, name=pl["name"], pos=pos_c, role=role)
            farm_2026_by_team[club].append((pid, pl["name"], pos_c, lv))

    # 6. Load standings-archive.json.gz for accurate prior-year draft order
    with gzip.open(MLB_DOCS / "standings-archive.json.gz", "rt", encoding="utf-8") as f:
        standings = json.load(f)["standings"]

    def draft_order_for(year: int, active_teams: list[str]) -> list[str]:
        prev = standings.get(str(year - 1))
        if not prev:
            return active_teams[:]
        rows = []
        for entry in prev:
            tkey, _tname, _lg, _div, _rk, w, l, _ws = entry
            abbr = tkey.split("-")[-1]
            club = ABBR_TO_DYN.get(abbr, abbr)
            if club in active_teams:
                pct = w / max(1, w + l)
                rows.append((pct, w, club))
        rows.sort(key=lambda x: (x[0], x[1], x[2]))
        order = []
        for _, _, c in rows:
            if c not in order:
                order.append(c)
        for c in active_teams:
            if c not in order:
                order.append(c)
        return order

    def estimate_starts(pid: int, role: str, pos: str) -> float:
        if pid == OHTANI_ID:
            return 1.0
        if role != "P":
            return 0.0
        pk = peaks.get(f"{pid}P")
        if pk and len(pk) >= 6:
            # pk[5] is stamina rating (20..80); >= 49 is starter in season.js / office.js
            return 0.88 if pk[5] >= 49 else 0.10
        rec = bio.get(pid)
        if rec and rec.get("starts") is not None:
            return round(float(rec["starts"]), 2)
        return 0.65 if (pid % 10) < 4 else 0.12

    def peak_score(pid: int, role: str) -> float:
        pk = peaks.get(f"{pid}{role}")
        if not pk:
            return 42.0
        return sum(pk[1:5]) / 4.0

    def prior_mlb_seasons(pid: int, year: int, debut_hint: int | None = None) -> int:
        yrs = mlb_seasons_of.get(pid)
        if yrs:
            return sum(1 for y in yrs if y < year)
        if debut_hint and debut_hint < year:
            return min(10, year - debut_hint)
        return 0

    def player_age(pid: int, year: int, fallback_age: int) -> int:
        rec = bio.get(pid)
        if rec and rec.get("birth_year"):
            age = year - rec["birth_year"]
            return max(17, min(46, age))
        return max(17, min(46, fallback_age))

    def build_row(pid: int, name: str, org: str, raw_pos: str, year: int, level: int,
                  basis: str, debut_hint: int | None = None, age_hint: int | None = None,
                  role_hint: str | None = None) -> list:
        if pid == POSADA_ID:
            role, pos = "B", "C"
        elif pid == OHTANI_ID:
            role, pos = "P", "SP/DH"
        else:
            rec = bio.get(pid, {})
            inferred_role = role_hint or rec.get("role")
            if not inferred_role:
                if f"{pid}P" in peaks and f"{pid}B" not in peaks:
                    inferred_role = "P"
                elif f"{pid}B" in peaks and f"{pid}P" not in peaks:
                    inferred_role = "B"
            role, pos = norm_pos(raw_pos or rec.get("pos"), inferred_role)
            if role == "P" and pos != "SP/DH":
                pos = "P"
        rec = bio.get(pid, {})
        fallback_age = age_hint if age_hint is not None else (27 if level == 7 else 21 + min(4, max(0, level - 2)))
        age = player_age(pid, year, fallback_age)
        prev_s = prior_mlb_seasons(pid, year, debut_hint)
        sv = min(1720, prev_s * 172) if level == 7 or prev_s > 0 else 0
        start_y = rec.get("start")
        if start_y is None:
            first_mlb = mlb_seasons_of[pid][0] if mlb_seasons_of.get(pid) else (debut_hint or year)
            start_y = min(year - 1, first_mlb - (2 if age >= 22 else 1))
        start_y = min(start_y, year - 1) if level == 7 else min(start_y, year)
        opt = 0 if sv >= 860 else (1 if sv >= 516 else (2 if sv >= 172 else 3))
        st = estimate_starts(pid, role, pos)
        # Note: office.js make() sets p.age = q.age + 1; store q.age = year_age - 1 for consistency
        return [pid, name, org, role, pos, age - 1, level, sv, start_y, opt, st, basis]

    total_bytes = 0
    for year in range(1996, 2027):
        active_teams = base_teams_28 if year < 1998 else all_teams_30
        active_set = set(active_teams)
        rows: list[list] = []
        used_pids: set[int] = set()
        team_counts: dict[str, int] = defaultdict(int)
        team_farm_counts: dict[str, int] = defaultdict(int)

        # A. MLB Roster for year Y
        if year <= 2025:
            by_team = season_rosters[year]
            for club in active_teams:
                for pid, pname, pos_raw, _stint in by_team.get(club, []):
                    if pid in used_pids:
                        continue
                    used_pids.add(pid)
                    row = build_row(pid, pname, club, pos_raw, year, 7, "rights")
                    rows.append(row)
                    team_counts[club] += 1
        else:
            # 2026: real 40-man rosters from rosters.json
            for club in active_teams:
                for pl in mlb_2026_by_team.get(club, []):
                    pid = int(pl["id"])
                    if pid in used_pids:
                        continue
                    used_pids.add(pid)
                    dyr = parse_year(pl.get("debutDate"))
                    age_h = int(pl.get("age") or 26)
                    r_hint = "P" if pl.get("positionGroup") == "pitcher" else "B"
                    # Players with active MLB status or prior MLB debut -> level 7; 40-man reserve rookies -> level 6
                    lv = 7 if (pl.get("status", {}).get("code") == "A" or (dyr and dyr < 2026)) else 6
                    row = build_row(pid, pl["name"], club, pl.get("position", "OF"), year, lv, "rights",
                                    debut_hint=dyr, age_hint=age_h, role_hint=r_hint)
                    rows.append(row)
                    team_counts[club] += 1

        # B. Farm system prospects for year Y
        farm_candidates: dict[str, list[tuple[float, list]]] = defaultdict(list)

        if year <= 2025:
            # B1. Future MLB debutants (Y+1 .. Y+4) already in their future club's farm system
            # (Exclude international pros who arrive later via Amateur.pros — we don't want 2001 Ichiro in SEA farm in 1998!)
            pro_ids = {
                112681, 114080, 115586, 121215, 134180, 277408, 400085, 408193, 425686,
                430565, 430788, 435338, 492706, 493137, 506606, 493120, 493131, 493133,
                493351, 493157, 499877, 612672, 547874, 493128, 506433, 493114, 547943,
                628329, 547989, 547888, 628356, 628317, 493200, 579328, 673451, 547942,
                685493, 673490, 660261, 807799, 673540, 684007, 673513, 808982, 672960,
                547973, 808967, 673548, 808963,
            }
            for pid, (debut_y, club, pos_raw) in debut_club_of.items():
                if pid in used_pids or pid in pro_ids or club not in active_set:
                    continue
                if not (year + 1 <= debut_y <= year + 4):
                    continue
                rec = bio.get(pid, {})
                start_y = rec.get("start")
                # Only include if already signed/drafted before year Y (or close enough to debut)
                if start_y is not None and start_y >= year:
                    continue
                age = player_age(pid, year, max(18, 23 - (debut_y - year)))
                if age < 17 or age > 30:
                    continue
                gap = debut_y - year
                lv = max(1, min(6, 7 - gap))
                row = build_row(pid, rec.get("name", f"Player {pid}"), club, pos_raw, year, lv, "affiliate", age_hint=age)
                rk = ranks_by_year[year].get(pid, 999)
                score = (200 - min(200, rk)) + peak_score(pid, row[3]) + lv * 2.5
                farm_candidates[club].append((score, row))

            # B2. Recent intake prospects (Y-4 .. Y-1) still in minors (not debuted yet or young AAA depth)
            for iy in range(max(1995, year - 4), year):
                for pid, pname, org, iage, pos_c, ilv in intake_by_year.get(iy, []):
                    if pid in used_pids or pid in pro_ids or org not in active_set:
                        continue
                    # Skip if player already retired before year Y
                    mlbs = mlb_seasons_of.get(pid)
                    if mlbs and mlbs[-1] < year - 1:
                        continue
                    age = iage + (year - iy)
                    if age > 27 or age < 17:
                        continue
                    lv = min(6, ilv + max(0, (year - iy) // 2))
                    row = build_row(pid, pname, org, pos_c, year, lv, "affiliate", age_hint=age)
                    rk = ranks_by_year[year].get(pid, 999)
                    score = (180 - min(180, rk)) + peak_score(pid, row[3]) + lv * 2.0 - (age - 20)
                    farm_candidates[org].append((score, row))

            # B3. For 1996-1999, also carry over young 1995 farm players not yet in MLB
            if year <= 1999:
                for d95 in players_1995:
                    pid = int(d95["pid"])
                    org = d95["org"]
                    if pid in used_pids or org not in active_set or int(d95["level"] or 1) >= 7:
                        continue
                    age = int(d95["age"]) + 1 + (year - 1995)
                    if age > 26:
                        continue
                    lv = min(6, int(d95["level"] or 1) + (year - 1995))
                    row = build_row(pid, d95["name"], org, d95["pos"], year, lv, "affiliate", age_hint=age, role_hint=d95["role"])
                    rk = ranks_by_year[year].get(pid, 999)
                    score = (160 - min(160, rk)) + peak_score(pid, row[3]) + lv * 1.5
                    farm_candidates[org].append((score, row))
        else:
            # 2026: real minor league rosters from minor-league-rosters.json
            for club in active_teams:
                for pid, pname, pos_c, lv in farm_2026_by_team.get(club, []):
                    if pid in used_pids:
                        continue
                    row = build_row(pid, pname, club, pos_c, year, lv, "affiliate")
                    rk = ranks_by_year[year].get(pid, 999)
                    score = (200 - min(200, rk)) + peak_score(pid, row[3]) + lv * 3.0
                    farm_candidates[club].append((score, row))

        # Select top ~52 farm prospects per club (ensuring positional depth: C, B, SP, RP)
        for club in active_teams:
            cands = farm_candidates.get(club, [])
            # Deduplicate by pid keeping highest score
            best_by_pid: dict[int, tuple[float, list]] = {}
            for sc, r in cands:
                pid = r[0]
                if pid in used_pids:
                    continue
                if pid not in best_by_pid or sc > best_by_pid[pid][0]:
                    best_by_pid[pid] = (sc, r)
            ranked = sorted(best_by_pid.values(), key=lambda x: (-x[0], x[1][0]))

            chosen: list[list] = []
            picked_ids: set[int] = set()
            # Guarantee catchers, fielders, starters, relievers in farm depth
            for pred, quota in [
                (lambda r: r[4] == "C", 3),
                (lambda r: r[3] == "P" and r[10] >= 0.5, 8),
                (lambda r: r[3] == "P" and r[10] < 0.5, 8),
                (lambda r: r[3] == "B", 16),
            ]:
                cnt = 0
                for _sc, r in ranked:
                    if cnt >= quota:
                        break
                    if r[0] not in picked_ids and pred(r):
                        chosen.append(r)
                        picked_ids.add(r[0])
                        cnt += 1
            for _sc, r in ranked:
                if len(chosen) >= 52:
                    break
                if r[0] not in picked_ids:
                    chosen.append(r)
                    picked_ids.add(r[0])
            for r in chosen:
                used_pids.add(r[0])
                rows.append(r)
                team_counts[club] += 1
                team_farm_counts[club] += 1

        # C. Free Agents pool (~110 real players who played Y-1/Y-2 and aren't on a year-Y roster)
        fa_cands: list[tuple[float, list]] = []
        ref_years = [year - 1, year - 2] if year <= 2025 else [2025, 2024]
        fa_seen: set[int] = set()
        for ry in ref_years:
            for club_r, plist in season_rosters.get(ry, {}).items():
                for pid, pname, pos_raw, _stint in plist:
                    if pid in used_pids or pid in fa_seen:
                        continue
                    age = player_age(pid, year, 30)
                    if age > 39 or age < 22:
                        continue
                    fa_seen.add(pid)
                    row = build_row(pid, pname, "FA", pos_raw, year, 6, "released", age_hint=age)
                    sc = peak_score(pid, row[3]) + (4 if ry == year - 1 else 0) - max(0, age - 34) * 2
                    fa_cands.append((sc, row))
        fa_cands.sort(key=lambda x: (-x[0], x[1][0]))
        fa_chosen: list[list] = []
        fa_ids: set[int] = set()
        for pred, quota in [
            (lambda r: r[4] == "C", 12),
            (lambda r: r[3] == "P" and r[10] >= 0.5, 24),
            (lambda r: r[3] == "P" and r[10] < 0.5, 24),
            (lambda r: r[3] == "B", 50),
        ]:
            cnt = 0
            for _sc, r in fa_cands:
                if cnt >= quota:
                    break
                if r[0] not in fa_ids and pred(r):
                    fa_chosen.append(r)
                    fa_ids.add(r[0])
                    cnt += 1
        for _sc, r in fa_cands:
            if len(fa_chosen) >= 120:
                break
            if r[0] not in fa_ids:
                fa_chosen.append(r)
                fa_ids.add(r[0])
        for r in fa_chosen:
            used_pids.add(r[0])
            rows.append(r)

        payload = {
            "year": year,
            "draftOrder": draft_order_for(year, active_teams),
            "cols": COLS,
            "players": rows,
        }
        out_path = OUT_DIR / f"start-{year}.json"
        txt = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        out_path.write_text(txt, encoding="utf-8")
        total_bytes += len(txt.encode("utf-8"))

        min_team = min(team_counts[t] for t in active_teams)
        max_team = max(team_counts[t] for t in active_teams)
        if year in (1996, 1998, 2001, 2005, 2012, 2017, 2020, 2024, 2025, 2026):
            print(
                f"start-{year}.json: {len(active_teams)} teams, {len(rows)} players "
                f"(team org min={min_team}, max={max_team}, FA={len(fa_chosen)}), "
                f"{len(txt)/1024:.1f} KB"
            )

    print(f"Generated 31 start-year files (1996-2026), total {total_bytes/1024/1024:.2f} MB")


if __name__ == "__main__":
    main()
