#!/usr/bin/env python3
"""Local metadata-only staging for the Gnobos progression catalog."""
from __future__ import annotations

import argparse
import csv
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

# Confirmed lineage changes; do not merge merely similar names or themes.
ALIASES = {("barbarian", "totem-warrior"): "wild-heart",
           ("barbarian", "path-of-the-wild-heart"): "wild-heart"}
NOT_SUBCLASSES = {("blood-hunter", "blood-curse"),
                  ("blood-hunter-homebrew", "blood-curse")}
EXTERNAL_SOURCE = re.compile(r"world of warcraft|homebrew", re.I)


def slug(value: str) -> str:
    text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def source_tier(record: dict) -> int:
    source = record.get("source_label") or ""
    if record.get("category") == "unearthed_arcana" or re.search(r"unearthed arcana|playtest", source, re.I):
        return 1
    if EXTERNAL_SOURCE.search(source) or EXTERNAL_SOURCE.search(record.get("class", "")) or record.get("category") == "homebrew":
        return 0
    return 2


def rank(record: dict) -> tuple[int, int, int]:
    tier = source_tier(record)
    edition = int(record["edition"])
    # Within an edition, only an explicit UA issue number establishes chronology.
    issue = re.search(r"unearthed arcana\s*#?\s*(\d+)", record.get("source_label") or "", re.I)
    return tier, edition, int(issue.group(1)) if tier == 1 and issue else 0


def choose_subclasses(grouped: dict) -> dict:
    """Consume the previously grouped JSON; produce exactly one record per lineage.

    Old revisions are not retained as options. Ambiguous equal-rank choices are
    quarantined instead of inventing chronology. This does not establish a license.
    """
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    excluded = []
    for cls in grouped["classes"]:
        name = cls["class_name"]
        for sub in cls["subclasses"]:
            key = (slug(name), slug(sub["subclass_name"]))
            if key in NOT_SUBCLASSES:
                excluded.append({"class": name, "name": sub["subclass_name"], "reason": "not-a-subclass"})
                continue
            key = (key[0], ALIASES.get(key, key[1]))
            for r in sub["records"]:
                if str(r.get("edition")) not in {"2014", "2024"}:
                    raise ValueError(f"Unsupported rules edition for {key}")
                groups[key].append({"class": name, "name": r["name"], "edition": str(r["edition"]),
                                    "source_label": r.get("source_label"), "source_url": r.get("source_url"),
                                    "category": r.get("category", "unknown")})
    classes: dict[str, list[dict]] = defaultdict(list)
    conflicts = []
    for (cls_id, lineage), records in sorted(groups.items()):
        highest = max(map(rank, records))
        best = [r for r in records if rank(r) == highest]
        unique = {json.dumps(r, sort_keys=True): r for r in best}
        if len(unique) != 1:
            conflicts.append({"class": cls_id, "lineage": lineage, "reason": "equal-rank", "candidates": best})
            continue
        picked = dict(next(iter(unique.values())))
        picked["id"] = f"{cls_id}:{lineage}"
        picked["source_review"] = ("playtest" if source_tier(picked) == 1 else
                                   "external" if source_tier(picked) == 0 else
                                   "unidentified" if not picked["source_label"] else "check-license")
        picked["automation"] = "unverified"
        if any(source_tier(r) == 0 and int(r["edition"]) > int(picked["edition"]) for r in records):
            conflicts.append({"class": cls_id, "lineage": lineage, "reason": "newer-external-adaptation-not-selected"})
        classes[picked["class"]].append(picked)
    result = [{"class_name": c, "subclass_count": len(rows), "subclasses": rows}
              for c, rows in sorted(classes.items())]
    return {"schema_version": 1, "kind": "subclass-candidates",
            "class_count": len(result), "subclass_count": sum(len(c["subclasses"]) for c in result),
            "classes": result, "audit": {"excluded": excluded, "conflicts": conflicts}}


def level(value: str) -> int:
    if value.strip().casefold() in {"cantrip", "truque"}:
        return 0
    match = re.fullmatch(r"([0-9])(?:st|nd|rd|th)?", value.strip(), re.I)
    if not match:
        raise ValueError(f"Invalid spell level: {value!r}")
    return int(match.group(1))


def flag(value: str) -> bool | None:
    normalized = "-" if value.strip() == "-" else slug(value)
    if normalized in {"true", "yes", "sim", "verdadeiro", "r", "1"}:
        return True
    if normalized in {"false", "no", "nao", "falso", "0", "-"}:
        return False
    return None


def csv_candidates(path: Path, kind: str, edition: str) -> dict:
    """Read a local authorized CSV; omit prose and unresolved rule expressions."""
    required = {"name", "level", "classes"} if kind == "spells" else {"feat", "category", "prerequisite", "repeatable"}
    candidates: dict[str, list[dict]] = defaultdict(list)
    errors = []
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        if not required.issubset({slug(x) for x in reader.fieldnames or []}):
            raise ValueError(f"Missing required headers: {sorted(required)}")
        for n, cells in enumerate(reader, 2):
            row = {slug(k): (v or "").strip() for k, v in cells.items() if k and isinstance(v, str)}
            name = row.get("name" if kind == "spells" else "feat", "")
            if not name:
                continue
            rec = {"id": slug(name), "name": name, "edition": edition,
                   "source_label": row.get("source") or None, "license": "unverified",
                   "automation": "unverified"}
            try:
                if kind == "spells":
                    if not row["classes"]:
                        raise ValueError("Missing class list")
                    rec.update(level=level(row["level"]), classes=sorted({slug(x) for x in re.split(r"[,;/]", row["classes"]) if slug(x)}),
                               school=row.get("school") or None, casting_time=row.get("casting-time") or None,
                               duration=row.get("duration") or None, range=row.get("range") or None,
                               components=row.get("components") or None, ritual=flag(row.get("ritual", "")),
                               concentration=flag(row.get("concentration", "")))
                else:
                    if not row["category"]:
                        raise ValueError("Missing feat category")
                    rec.update(category=slug(row["category"]), ability_increase=row.get("ability-increase") or None,
                               prerequisite=row.get("prerequisite") or None, repeatable=flag(row["repeatable"]))
            except ValueError as exc:
                errors.append({"row": n, "id": rec["id"], "error": str(exc)})
                continue
            candidates[rec["id"]].append(rec)
    accepted, conflicts = [], []
    for ident, rows in sorted(candidates.items()):
        unique = {json.dumps(r, sort_keys=True): r for r in rows}
        if len(unique) == 1:
            accepted.append(next(iter(unique.values())))
        else:
            conflicts.append({"id": ident, "reason": "conflicting-metadata", "count": len(rows)})
    return {"schema_version": 1, "kind": f"{kind}-candidates", "count": len(accepted),
            "records": accepted, "audit": {"errors": errors, "conflicts": conflicts}}


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("kind", choices=["subclasses", "spells", "feats"])
    p.add_argument("input", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--edition", choices=["2014", "2024"], default="2024")
    args = p.parse_args()
    if args.input.resolve() == args.output.resolve():
        p.error("Input and output must differ")
    result = (choose_subclasses(json.loads(args.input.read_text(encoding="utf-8")))
              if args.kind == "subclasses" else csv_candidates(args.input, args.kind, args.edition))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in result.items() if k not in ("classes", "records")}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
