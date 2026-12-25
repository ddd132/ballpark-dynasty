#!/usr/bin/env python3
"""Synchronize and audit ?v= cache-busting query strings across public/."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"

VERSIONED_REF_RE = re.compile(
    r"""(?P<quote>["'])"""
    r"""(?P<path>(?!https?:|data:|blob:|mailto:|//)[A-Za-z0-9_./-]+\.(?:js|mjs|css|json|gz|webmanifest|png|webp|woff2|svg))"""
    r"""\?v=(?P<ver>[A-Za-z0-9_.-]+)"""
    r"""(?P=quote)"""
)

UNVERSIONED_ESM_RE = re.compile(
    r"""(?P<prefix>\b(?:from|import)\s*\(?\s*)"""
    r"""(?P<quote>["'])"""
    r"""(?P<path>\.\.?/[A-Za-z0-9_./-]+\.js)"""
    r"""(?P=quote)"""
)


def sha8(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:8]


def read_preserve_newlines(path: Path) -> str:
    with open(path, "r", encoding="utf-8", newline="") as fh:
        return fh.read()


def write_preserve_newlines(path: Path, content: str) -> None:
    with open(path, "w", encoding="utf-8", newline="") as fh:
        fh.write(content)


def resolve_ref(source_file: Path, raw_path: str) -> Path:
    if raw_path.startswith("/"):
        return (PUBLIC / raw_path.lstrip("/")).resolve()
    return (source_file.parent / raw_path).resolve()


def iter_source_files() -> list[Path]:
    files: list[Path] = []
    for ext in ("*.html", "*.js", "*.mjs"):
        for p in sorted(PUBLIC.rglob(ext)):
            if "data" in p.relative_to(PUBLIC).parts and p.suffix == ".json":
                continue
            files.append(p)
    return files


def analyze_and_converge() -> tuple[dict[Path, str], dict]:
    source_files = iter_source_files()
    original_texts: dict[Path, str] = {p: read_preserve_newlines(p) for p in source_files}
    working_texts: dict[Path, str] = dict(original_texts)
    pub_resolved = PUBLIC.resolve()

    observed_versions: dict[str, set[str]] = defaultdict(set)
    version_locations: dict[str, list[str]] = defaultdict(list)
    missing_refs: list[dict] = []
    versioned_targets: set[Path] = set()

    for src, text in original_texts.items():
        src_rel = src.relative_to(PUBLIC).as_posix()
        for match in VERSIONED_REF_RE.finditer(text):
            raw_path = match.group("path")
            ver = match.group("ver")
            target = resolve_ref(src, raw_path)
            if not target.exists() or not str(target).startswith(str(pub_resolved)):
                missing_refs.append({"source": src_rel, "ref": f"{raw_path}?v={ver}"})
                continue
            versioned_targets.add(target)
            target_rel = target.relative_to(pub_resolved).as_posix()
            observed_versions[target_rel].add(ver)
            version_locations[f"{target_rel}?v={ver}"].append(src_rel)

    for src, text in original_texts.items():
        if src.suffix not in (".js", ".mjs"):
            continue
        src_rel = src.relative_to(PUBLIC).as_posix()
        for match in UNVERSIONED_ESM_RE.finditer(text):
            raw_path = match.group("path")
            target = resolve_ref(src, raw_path)
            if target in versioned_targets:
                target_rel = target.relative_to(pub_resolved).as_posix()
                observed_versions[target_rel].add("<unversioned>")
                version_locations[f"{target_rel}?v=<unversioned>"].append(src_rel)

    duplicate_module_versions = {
        asset: {ver: sorted(set(version_locations[f"{asset}?v={ver}"])) for ver in sorted(vers)}
        for asset, vers in sorted(observed_versions.items())
        if len(vers) > 1
    }

    def current_hash(target: Path) -> str:
        if target in working_texts:
            return sha8(working_texts[target].encode("utf-8"))
        return sha8(target.read_bytes())

    for src, text in list(working_texts.items()):
        if src.suffix not in (".js", ".mjs"):
            continue

        def attach_ver(match: re.Match) -> str:
            raw_path = match.group("path")
            target = resolve_ref(src, raw_path)
            if target not in versioned_targets:
                return match.group(0)
            q = match.group("quote")
            return f"{match.group('prefix')}{q}{raw_path}?v={current_hash(target)}{q}"

        working_texts[src] = UNVERSIONED_ESM_RE.sub(attach_ver, text)

    passes = 0
    for passes in range(1, 12):
        changed = False
        next_texts: dict[Path, str] = {}
        for src, text in working_texts.items():
            def repl(match: re.Match) -> str:
                nonlocal changed
                q = match.group("quote")
                raw_path = match.group("path")
                old_ver = match.group("ver")
                target = resolve_ref(src, raw_path)
                if not target.exists() or not str(target).startswith(str(pub_resolved)):
                    return match.group(0)
                new_ver = current_hash(target)
                if new_ver != old_ver:
                    changed = True
                return f"{q}{raw_path}?v={new_ver}{q}"

            next_texts[src] = VERSIONED_REF_RE.sub(repl, text)
        working_texts = next_texts
        if not changed:
            break

    modified_files = [
        p.relative_to(ROOT).as_posix()
        for p in source_files
        if working_texts[p] != original_texts[p]
    ]

    report = {
        "scanned_files": len(source_files),
        "total_versioned_assets": len(observed_versions),
        "convergence_passes": passes,
        "missing_refs": missing_refs,
        "duplicate_module_versions": duplicate_module_versions,
        "files_needing_sync": modified_files,
    }
    return working_texts, report


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit and sync ?v= content hashes across public/.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--apply", action="store_true")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    working_texts, report = analyze_and_converge()

    if args.apply:
        if report["missing_refs"]:
            print("ERROR: Broken asset refs found:", report["missing_refs"], file=sys.stderr)
            return 1
        for rel in report["files_needing_sync"]:
            write_preserve_newlines(ROOT / rel, working_texts[ROOT / rel])

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"=== 獨立王朝靜態資產快取檢查 (scanned {report['scanned_files']} files) ===")
        print(f"• 追蹤資產數：{report['total_versioned_assets']}（收斂輪數：{report['convergence_passes']}）")
        print(f"• 失效路徑數：{len(report['missing_refs'])}｜多版本分裂數：{len(report['duplicate_module_versions'])}")
        if args.apply:
            print(f"✓ 已自動同步更新 {len(report['files_needing_sync'])} 個檔案。")
        else:
            print(f"• 待同步檔案數：{len(report['files_needing_sync'])}")

    if report["missing_refs"] or (args.strict and (report["duplicate_module_versions"] or report["files_needing_sync"]) and not args.apply):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
