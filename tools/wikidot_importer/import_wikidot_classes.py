#!/usr/bin/env python3
"""Local Wikidot class/subclass importer for Gnobos VTT.

Downloads pages only when explicitly run. Extracted page text stays in the local
output directory (ignored by Git); this repository contains the importer, not
a redistributed copy of the wiki's rule text.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
from dataclasses import asdict, dataclass
from html.parser import HTMLParser
from pathlib import Path
from typing import Iterable
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse, unquote
from urllib.request import Request, urlopen

SITES = {
    "2014": {
        "base": "https://dnd5e.wikidot.com/",
        "index": "https://dnd5e.wikidot.com/class:all",
        "home": "https://dnd5e.wikidot.com/",
    },
    "2024": {
        "base": "https://dnd2024.wikidot.com/",
        "index": "https://dnd2024.wikidot.com/class:all",
        "home": "https://dnd2024.wikidot.com/",
    },
}
CLASS_NAMES = {
    "artificer", "barbarian", "bard", "cleric", "druid", "fighter",
    "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock",
    "wizard", "blood hunter",
}
SUBCLASS_HEADING = re.compile(
    r"subclass|published|unearthed arcana|primal path|bard college|"
    r"divine domain|druid circle|martial archetype|monastic tradition|"
    r"sacred oath|ranger archetype|roguish archetype|sorcerous origin|"
    r"otherworldly patron|arcane tradition|artificer specialist|"
    r"primal path|rogue archetype",
    re.I,
)
LEVEL_FEATURE = re.compile(
    r"^(?:level\s*)?(\d{1,2})(?:st|nd|rd|th)?\s*(?:level)?\s*[:—-]\s*(.+)$",
    re.I,
)
UA_MARKERS = re.compile(r"\bUA\d*\b|unearthed arcana|playtest", re.I)
UA_YEAR = re.compile(r"\b(?:19|20)\d{2}\b")
UA_ISSUE = re.compile(r"(?:unearthed\s+arcana|\bUA)\s*#?\s*(\d+)\b", re.I)
UA_CUTOFF_YEAR = 2020
SUBCLASS_LEVEL_PATTERNS = (
    re.compile(r"\b(?:level\s*)?(\d{1,2})\s*\+\s+(?:[A-Za-z’'-]+\s+){0,8}feature\b", re.I),
    re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)-level\b", re.I),
    re.compile(r"\b(?:(?:starting|beginning)\s+)?when you [^.]{0,180}?\b(?:at|reach)\s+(\d{1,2})(?:st|nd|rd|th)?\s+level\b", re.I),
    re.compile(r"\b(?:(?:starting|beginning)\s+)?(?:also\s+at|by|at)\s+(\d{1,2})(?:st|nd|rd|th)?\s+level\b", re.I),
    re.compile(r"\b(?:starting|beginning)\s+at\s+(\d{1,2})(?:st|nd|rd|th)?\s+level\b", re.I),
)
BOILERPLATE_HEADINGS = {"dnd 5th edition", "d&d 5e (2024)", "5th edition 2024 content", "community wiki", "site navigation", "create a page"}
HOME_MARKERS = re.compile(r"homebrew|unofficial", re.I)

# Unearthed Arcana playtests later published under a different subclass name.
# Collapse an alias only when its published counterpart is also present.
SUBCLASS_SUPERSESSION = {
    "cleric": {"unity": "peace"},
    "fighter": {"psi knight": "psi warrior"},
    "sorcerer": {"psionic soul": "aberrant mind", "lunar magic": "lunar sorcery"},
    "warlock": {"noble genie": "genie"},
}


@dataclass
class Link:
    label: str
    url: str


class WikiHTML(HTMLParser):
    """Small stdlib parser retaining headings, links, tables and readable text."""
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.events: list[dict] = []
        self._anchor: dict | None = None
        self._heading: dict | None = None
        self._cell: list[str] | None = None
        self._row: list[str] | None = None
        self._table: list[list[str]] | None = None
        self._skip = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attrs_d = dict(attrs)
        if tag in {"script", "style", "noscript"}:
            self._skip += 1
        if self._skip:
            return
        if tag == "a" and attrs_d.get("href"):
            self._anchor = {"url": attrs_d["href"], "parts": []}
        if re.fullmatch(r"h[1-6]", tag):
            self._heading = {"level": int(tag[1]), "parts": []}
        if tag == "table" and self._table is None:
            self._table = []
        if tag == "tr" and self._table is not None:
            self._row = []
        if tag in {"td", "th"} and self._row is not None:
            self._cell = []

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style", "noscript"}:
            self._skip = max(0, self._skip - 1)
            return
        if self._skip:
            return
        if tag == "a" and self._anchor is not None:
            label = clean("".join(self._anchor["parts"]))
            if label:
                self.events.append({"type": "link", "label": label, "url": self._anchor["url"]})
            self._anchor = None
        if re.fullmatch(r"h[1-6]", tag) and self._heading is not None:
            value = clean("".join(self._heading["parts"]))
            if value:
                self.events.append({"type": "heading", "level": self._heading["level"], "text": value})
            self._heading = None
        if tag in {"td", "th"} and self._cell is not None and self._row is not None:
            self._row.append(clean("".join(self._cell)))
            self._cell = None
        if tag == "tr" and self._row is not None and self._table is not None:
            if self._row:
                self._table.append(self._row)
            self._row = None
        if tag == "table" and self._table is not None:
            self.events.append({"type": "table", "rows": self._table})
            self._table = None

    def handle_data(self, data: str) -> None:
        if self._skip:
            return
        value = clean(data)
        if not value:
            return
        if self._anchor is not None:
            self._anchor["parts"].append(value)
        if self._heading is not None:
            self._heading["parts"].append(value)
        if self._cell is not None:
            self._cell.append(value)
        # Keep non-table text as a readable sequence; tables are represented separately.
        if self._cell is None and self._anchor is None and self._heading is None:
            self.events.append({"type": "text", "text": value})


def clean(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def stable_id(edition: str, kind: str, url: str) -> str:
    path = unquote(urlparse(url).path).strip("/").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", path).strip("-") or "page"
    return f"5e-{edition}-{kind}-{slug}"


def parse_html(html: str) -> list[dict]:
    parser = WikiHTML()
    parser.feed(html)
    return parser.events


def absolute_links(events: Iterable[dict], page_url: str, host: str) -> list[Link]:
    found: dict[str, Link] = {}
    for event in events:
        if event.get("type") != "link":
            continue
        url = urljoin(page_url, event["url"])
        parsed = urlparse(url)
        if parsed.scheme not in {"http", "https"} or parsed.netloc.lower() != host.lower():
            continue
        if parsed.fragment or any(x in parsed.path.lower() for x in ("spell:", "feat:", "item:", "weapon:", "armor:")):
            continue
        found[url] = Link(event["label"], url)
    return list(found.values())


def is_archived_ua(value: str) -> bool:
    """Identify UA published before 2020 using its year or official issue number."""
    if not UA_MARKERS.search(value):
        return False
    year_match = UA_YEAR.search(value)
    if year_match:
        return int(year_match.group()) < UA_CUTOFF_YEAR
    issue_match = UA_ISSUE.search(value)
    # The official D&D 5e UA archive numbers issues 1–66 from 2015–2019;
    # issue 67 begins the 2020 series. Keep unknown/unlabelled material for review.
    return bool(issue_match and int(issue_match.group(1)) <= 66)


def classify(label: str, context: str = "") -> str:
    joined = f"{label} {context}"
    if UA_MARKERS.search(joined):
        return "unearthed_arcana_archived" if is_archived_ua(joined) else "unearthed_arcana"
    if HOME_MARKERS.search(joined):
        return "homebrew"
    if re.search(r"setting|eberron|ravenloft|ravnica|dragonlance|wildemount|theros|spelljammer|planescape|innistrad|amonkhet", joined, re.I):
        return "setting"
    return "published_or_unclassified"


def discover_classes(events: list[dict], page_url: str, host: str) -> list[Link]:
    links = absolute_links(events, page_url, host)
    result: dict[str, Link] = {}
    for link in links:
        label = re.sub(r"\s*\([^)]*\)\s*", "", link.label).strip().lower()
        path = unquote(urlparse(link.url).path).strip("/").lower()
        parts = path.split(":", 1)
        slug = parts[0].replace("-", " ")
        suffix = parts[1] if len(parts) == 2 else ""
        # Canonical class pages are /class-slug (2014) or /class:main
        # (2024). Other paths under a class slug are usually subclasses,
        # features, or alternate/homebrew variants and must not inflate the
        # class index count.
        canonical_route = not suffix or suffix == "main"
        if canonical_route and (label.lower() in CLASS_NAMES or slug in CLASS_NAMES):
            # Do not treat UA-only class variants as the canonical class page.
            if UA_MARKERS.search(link.label):
                continue
            result[link.url] = link
    return list(result.values())


def discover_subclasses(events: list[dict], page_url: str, host: str) -> list[dict]:
    links = absolute_links(events, page_url, host)
    selected: list[dict] = []
    section = ""
    saw_subclass_section = False
    for event in events:
        if event["type"] == "heading":
            section = event["text"]
        elif event["type"] == "link":
            url = urljoin(page_url, event["url"])
            if urlparse(url).netloc.lower() != host.lower():
                continue
            path = unquote(urlparse(url).path).lower()
            if any(x in path for x in ("spell:", "feat:", "item:", "weapon:", "armor:")):
                continue
            if UA_MARKERS.search(event["label"]) and re.search(r"unearthed\s+arcana\s+\d+|\bUA\s*#?\d+", event["label"], re.I):
                continue
            if SUBCLASS_HEADING.search(section):
                saw_subclass_section = True
                category = classify(event["label"], section)
                if category == "unearthed_arcana_archived":
                    continue
                selected.append({
                    "name": event["label"],
                    "url": url,
                    "category": category,
                })
    # If the class page has no explicit subclass heading, use links whose URL
    # is nested under the class slug; never silently guess from all page links.
    if not selected and not saw_subclass_section:
        class_slug = unquote(urlparse(page_url).path).strip("/").split(":")[0].lower()
        for link in links:
            path = unquote(urlparse(link.url).path).strip("/").lower()
            if ":" in path and path.split(":")[0] == class_slug and path != class_slug + ":main":
                category = classify(link.label)
                if category == "unearthed_arcana_archived":
                    continue
                selected.append({
                    "name": link.label,
                    "url": link.url,
                    "category": category,
                })
    # Prefer a published page over a playtest page when both describe the same subclass.
    # Some playtests were renamed before publication (e.g. Unity -> Peace).
    class_slug = unquote(urlparse(page_url).path).strip("/").split(":")[0].lower()
    aliases = SUBCLASS_SUPERSESSION.get(class_slug, {})
    by_name: dict[str, list[dict]] = {}
    for item in selected:
        if item["url"] == page_url:
            continue
        key = re.sub(r"\s*\((?:UA|20\d{2})\)\s*$", "", clean(item["name"]), flags=re.I).casefold()
        key = aliases.get(key, key)
        by_name.setdefault(key, []).append(item)
    deduped: list[dict] = []
    for candidates in by_name.values():
        candidates.sort(key=lambda item: (
            item["category"] == "unearthed_arcana",
            urlparse(item["url"]).path.lower().endswith("-ua"),
            item["url"],
        ))
        deduped.append(candidates[0])
    return deduped


def extract_page(html: str, url: str, edition: str, kind: str) -> dict:
    events = parse_html(html)
    headings = [e for e in events if e["type"] == "heading"]
    tables = [e["rows"] for e in events if e["type"] == "table"]
    lines = [e["text"] for e in events if e["type"] == "text"]
    progression: list[dict] = []
    for table in tables:
        if not table:
            continue
        # Some 2014 pages prepend a caption row (e.g. "The Barbarian")
        # before the actual progression-table header.
        header_row_index = next(
            (
                index for index, row in enumerate(table)
                if "level" in {clean(cell).lower() for cell in row}
                and ({"features", "class features"} & {clean(cell).lower() for cell in row})
            ),
            None,
        )
        if header_row_index is None:
            continue
        headers = [clean(cell).lower() for cell in table[header_row_index]]
        level_index = headers.index("level")
        feature_index = next(i for i, header in enumerate(headers) if header in {"features", "class features"})
        for row in table[header_row_index + 1:]:
            if len(row) <= max(level_index, feature_index):
                continue
            level_match = re.search(r"\d+", row[level_index])
            if not level_match:
                continue
            level = int(level_match.group())
            feature_names = [
                clean(name) for name in re.split(r",|;|\s+\+\s+", row[feature_index])
                if clean(name) and clean(name) not in {"—", "-", "None"}
            ]
            progression.append({
                "level": level,
                "feature_names": feature_names,
                "values": {headers[i]: row[i] for i in range(min(len(headers), len(row)))},
            })

    features: list[dict] = []
    # 2024 pages usually encode the level in the heading ("Level 3: ...").
    # 2014 pages often use plain feature headings, so map those back to the
    # level progression table instead of silently returning no features.
    feature_levels: dict[str, int] = {}
    for entry in progression:
        for feature_name in entry["feature_names"]:
            normalized = re.sub(r"\s*\([^)]*\)\s*", "", clean(feature_name)).casefold()
            if normalized:
                feature_levels.setdefault(normalized, entry["level"])

    current: dict | None = None
    for event in events:
        if event["type"] == "heading":
            match = LEVEL_FEATURE.match(event["text"])
            if match:
                current = {"level": int(match.group(1)), "name": clean(match.group(2)), "text": []}
                features.append(current)
            else:
                normalized = re.sub(r"\s*\([^)]*\)\s*", "", clean(event["text"])).casefold()
                inferred_level = feature_levels.get(normalized)
                if inferred_level is not None:
                    current = {"level": inferred_level, "name": clean(event["text"]), "text": []}
                    features.append(current)
                elif kind == "subclass" and normalized not in BOILERPLATE_HEADINGS:
                    # Subclass pages often use plain feature headings without a
                    # level in the heading or a class progression table. Keep
                    # the feature and its description; infer a level only when
                    # the page states it explicitly in the opening sentence.
                    current = {"level": None, "name": clean(event["text"]), "text": []}
                    features.append(current)
                else:
                    current = None
        elif event["type"] == "text" and current is not None:
            current["text"].append(event["text"])
    for feature in features:
        description = clean(" ".join(feature.pop("text")))
        if kind == "subclass" and feature["level"] is None:
            opening = description[:350]
            for level_pattern in SUBCLASS_LEVEL_PATTERNS:
                level_match = level_pattern.search(opening)
                if level_match:
                    feature["level"] = int(level_match.group(1))
                    break
        feature["description"] = description
    # Empty headings (site chrome and table labels) are not class features.
    features = [feature for feature in features if feature["description"]]
    # Match the source within its own text node. Joining every paragraph first
    # lets the source label absorb all later feature descriptions on the page.
    source_match = next(
        (match for line in lines if (match := re.search(r"Sources?:\s*([^|]+?)\s*$", line, re.I))),
        None,
    )
    return {
        "id": stable_id(edition, kind, url),
        "kind": kind,
        "edition": edition,
        "name": headings[0]["text"] if headings else unquote(urlparse(url).path).split(":")[0].title(),
        "source_label": clean(source_match.group(1)) if source_match else None,
        "source_url": url,
        "headings": [h["text"] for h in headings],
        "tables": tables,
        "progression": progression,
        "features": features,
        "text": clean(" ".join(lines)),
        "parser_warnings": [],
    }


class Fetcher:
    def __init__(self, cache_dir: Path, delay: float = 1.0, timeout: float = 25.0):
        self.cache_dir = cache_dir
        self.delay = delay
        self.timeout = timeout
        self.last_request = 0.0

    def get(self, url: str) -> str:
        digest = hashlib.sha256(url.encode()).hexdigest()
        cache_file = self.cache_dir / f"{digest}.html"
        if cache_file.exists():
            return cache_file.read_text(encoding="utf-8")
        wait = self.delay - (time.monotonic() - self.last_request)
        if wait > 0:
            time.sleep(wait)
        request = Request(url, headers={
            "User-Agent": "GnobosVTT-WikidotImporter/0.1 (personal tabletop project; contact via GitHub)",
            "Accept": "text/html,application/xhtml+xml",
        })
        try:
            with urlopen(request, timeout=self.timeout) as response:
                charset = response.headers.get_content_charset() or "utf-8"
                html = response.read().decode(charset, errors="replace")
        except (HTTPError, URLError, TimeoutError) as exc:
            raise RuntimeError(f"Falha ao baixar {url}: {exc}") from exc
        self.last_request = time.monotonic()
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(html, encoding="utf-8")
        return html


def import_edition(edition: str, output: Path, delay: float, refresh: bool) -> dict:
    site = SITES[edition]
    cache = output / ".cache"
    fetcher = Fetcher(cache, delay=delay)
    if refresh and cache.exists():
        for item in cache.glob("*.html"):
            item.unlink()
    host = urlparse(site["base"]).netloc
    # The 2014 wiki uses a homepage class directory; the 2024 wiki also has
    # a dedicated class:all index. Fall back to the homepage if the index is absent.
    class_links: list[Link] = []
    try:
        index_html = fetcher.get(site["index"])
        class_links = discover_classes(parse_html(index_html), site["index"], host)
    except RuntimeError:
        pass
    if not class_links:
        home_html = fetcher.get(site["home"])
        class_links = discover_classes(parse_html(home_html), site["home"], host)
    # The 2014 front page renders class names as headings rather than links.
    # These are canonical class routes on that wiki; page fetches below verify them.
    if not class_links and edition == "2014":
        class_links = [
            Link(name.title(), urljoin(site["base"], slug))
            for name, slug in [
                ("Artificer", "artificer"), ("Barbarian", "barbarian"),
                ("Bard", "bard"), ("Cleric", "cleric"), ("Druid", "druid"),
                ("Fighter", "fighter"), ("Monk", "monk"), ("Paladin", "paladin"),
                ("Ranger", "ranger"), ("Rogue", "rogue"), ("Sorcerer", "sorcerer"),
                ("Warlock", "warlock"), ("Wizard", "wizard"),
                ("Blood Hunter (Homebrew)", "blood-hunter"),
            ]
        ]
    if not class_links:
        raise RuntimeError(f"Nenhuma classe encontrada no índice {site['index']}; estrutura mudou?")

    classes: list[dict] = []
    subclasses: list[dict] = []
    failures: list[dict] = []
    for class_link in class_links:
        try:
            html = fetcher.get(class_link.url)
            page = extract_page(html, class_link.url, edition, "class")
            page["name"] = class_link.label
            page["category"] = classify(class_link.label)
            page["subclasses"] = discover_subclasses(parse_html(html), class_link.url, host)
            classes.append(page)
            retained_subclasses: list[dict] = []
            for sub in page["subclasses"]:
                try:
                    sub_html = fetcher.get(sub["url"])
                    record = extract_page(sub_html, sub["url"], edition, "subclass")
                    record["name"] = sub["name"]
                    record["class_name"] = class_link.label
                    record["category"] = classify(
                        sub["name"],
                        record.get("source_label") or record.get("text") or sub["category"],
                    )
                    if record["category"] == "unearthed_arcana_archived":
                        continue
                    retained_subclasses.append({
                        "name": sub["name"],
                        "url": sub["url"],
                        "category": record["category"],
                    })
                    subclasses.append(record)
                except RuntimeError as exc:
                    failures.append({"url": sub["url"], "error": str(exc)})
            page["subclasses"] = retained_subclasses
        except RuntimeError as exc:
            failures.append({"url": class_link.url, "error": str(exc)})

    return {
        "schema_version": 1,
        "edition": edition,
        "source_site": site["base"],
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "counts": {"classes": len(classes), "subclasses": len(subclasses), "failures": len(failures)},
        "classes": classes,
        "subclasses": subclasses,
        "failures": failures,
        "notice": "Conteúdo extraído para uso local. Verifique direitos, termos e atribuição antes de redistribuir.",
    }



def live_smoke(edition: str, output: Path, delay: float) -> dict:
    """Fetch one class page per edition to catch live layout and connectivity drift."""
    site = SITES[edition]
    fetcher = Fetcher(output / edition / ".cache", delay=delay)
    host = urlparse(site["base"]).netloc
    # The 2014 wiki does not expose the 2024-style class:all route;
    # it returns HTTP 404. Treat an unavailable index as a signal to inspect
    # the homepage, just as the full importer does.
    try:
        index_html = fetcher.get(site["index"])
        class_links = discover_classes(parse_html(index_html), site["index"], host)
    except RuntimeError:
        class_links = []
    if not class_links:
        home_html = fetcher.get(site["home"])
        class_links = discover_classes(parse_html(home_html), site["home"], host)
    if not class_links and edition == "2014":
        class_links = [Link("Barbarian", urljoin(site["base"], "barbarian"))]
    if not class_links:
        raise RuntimeError(f"Nenhuma classe encontrada no índice live {site['index']}")
    sample = next(
        (item for item in class_links if "barbarian" in item.label.casefold()
         or "barbarian" in urlparse(item.url).path.casefold()),
        class_links[0],
    )
    html = fetcher.get(sample.url)
    record = extract_page(html, sample.url, edition, "class")
    subclasses = discover_subclasses(parse_html(html), sample.url, host)
    if not record["headings"]:
        raise RuntimeError(f"Página live sem headings reconhecíveis: {sample.url}")
    return {
        "edition": edition,
        "classes_discovered": len(class_links),
        "sample_class": sample.label,
        "sample_headings": len(record["headings"]),
        "sample_progression_rows": len(record["progression"]),
        "sample_features": len(record["features"]),
        "sample_subclasses_discovered": len(subclasses),
        "sample_url": sample.url,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Import D&D 5e classes/subclasses from Wikidot into local JSON.")
    parser.add_argument("--edition", choices=["2014", "2024", "both"], default="both")
    parser.add_argument("--output", type=Path, default=Path(".cache/wikidot-classes"))
    parser.add_argument("--delay", type=float, default=1.25, help="seconds between network requests (default: 1.25)")
    parser.add_argument("--refresh", action="store_true", help="clear local HTML cache before importing")
    parser.add_argument("--live-smoke", action="store_true", help="fetch one class page per edition and validate live parsing")
    args = parser.parse_args()
    editions = ["2014", "2024"] if args.edition == "both" else [args.edition]
    args.output.mkdir(parents=True, exist_ok=True)
    summaries = []
    if args.live_smoke:
        for edition in editions:
            try:
                summaries.append(live_smoke(edition, args.output, args.delay))
            except Exception as exc:
                print(f"[{edition}] LIVE SMOKE ERRO: {exc}", file=sys.stderr)
                summaries.append({"edition": edition, "error": str(exc)})
        print(json.dumps(summaries, ensure_ascii=False, indent=2))
        return 1 if any("error" in item for item in summaries) else 0
    for edition in editions:
        try:
            data = import_edition(edition, args.output / edition, args.delay, args.refresh)
            target = args.output / f"classes-{edition}.json"
            target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            summaries.append(data["counts"] | {"edition": edition, "file": str(target)})
        except Exception as exc:  # report an edition failure without hiding the other edition
            print(f"[{edition}] ERRO: {exc}", file=sys.stderr)
            summaries.append({"edition": edition, "error": str(exc)})
    print(json.dumps(summaries, ensure_ascii=False, indent=2))
    return 1 if any("error" in item for item in summaries) else 0


if __name__ == "__main__":
    raise SystemExit(main())
