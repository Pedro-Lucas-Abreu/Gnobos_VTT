#!/usr/bin/env python3
"""Audit local JSON exports produced by the Wikidot class importer."""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter, defaultdict
from pathlib import Path


def normalized(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.casefold()).strip()


def audit_file(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    classes = data.get("classes", [])
    subclasses = data.get("subclasses", [])
    failures = data.get("failures", [])
    duplicate_groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for item in subclasses:
        duplicate_groups[(normalized(item.get("class_name", "")), normalized(item.get("name", "")))].append(item)
    duplicates = [
        {
            "class_name": entries[0].get("class_name"),
            "name": entries[0].get("name"),
            "urls": sorted({entry.get("source_url", "") for entry in entries}),
            "categories": sorted({entry.get("category", "unknown") for entry in entries}),
        }
        for entries in duplicate_groups.values()
        if len({entry.get("source_url", "") for entry in entries}) > 1
    ]
    old_ua = []
    for item in [*classes, *subclasses]:
        source = " ".join(str(item.get(key) or "") for key in ("name", "source_label", "text"))
        if re.search(r"unearthed arcana|\bUA\d*\b|playtest", source, re.I):
            years = [int(year) for year in re.findall(r"\b(?:19|20)\d{2}\b", source)]
            issue_match = re.search(r"(?:unearthed\s+arcana|\bUA)\s*#?\s*(\d+)\b", source, re.I)
            old_by_year = bool(years and min(years) < 2020)
            old_by_issue = bool(issue_match and int(issue_match.group(1)) <= 66)
            if old_by_year or old_by_issue:
                old_ua.append({"name": item.get("name"), "source_url": item.get("source_url"), "years": years, "ua_issue": int(issue_match.group(1)) if issue_match else None})
    return {
        "edition": data.get("edition"),
        "counts": {
            "classes": len(classes),
            "subclasses": len(subclasses),
            "failures": len(failures),
            "classes_without_progression": sum(not item.get("progression") for item in classes),
            "classes_without_features": sum(not item.get("features") for item in classes),
            "subclasses_without_source_label": sum(not item.get("source_label") for item in subclasses),
            "subclasses_without_features": sum(not item.get("features") for item in subclasses),
            "subclass_features_without_level": sum(
                feature.get("level") is None
                for item in subclasses
                for feature in item.get("features", [])
            ),
        },
        "class_categories": dict(Counter(item.get("category", "unknown") for item in classes)),
        "subclass_categories": dict(Counter(item.get("category", "unknown") for item in subclasses)),
        "duplicate_subclasses": duplicates,
        "old_ua_retained": old_ua,
        "failures": failures,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, required=True)
    args = parser.parse_args()
    reports = [audit_file(args.input / f"classes-{edition}.json") for edition in ("2014", "2024")]
    output = {"editions": reports}
    target = args.input / "audit-summary.json"
    target.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(output, ensure_ascii=False, indent=2))
    return 1 if any(report["counts"]["failures"] for report in reports) else 0


if __name__ == "__main__":
    raise SystemExit(main())
