"""Rebuild packages/rules/src/data/srd-5.2-progression.ts (level tables, species, backgrounds, gear).

Usage: python3 -I scripts/import-srd-progression.py <5e-database>/src/2024/en
Source: github.com/5e-bits/5e-database (MIT), text from SRD 5.2 (CC BY 4.0).
Only ids, names and numbers go here; the English prose stays in the options and spells catalogs.
"""
import json, pathlib, re, sys

base = pathlib.Path(sys.argv[1])
def load(name): return json.load(open(base / f"5e-SRD-{name}.json", encoding="utf-8"))
def clean(text):
    # Undo words split by the PDF's line breaks, keeping "two- or three-".
    return re.sub(r"([a-z])- (?!(?:or|and|to)\b)([a-z])", r"\1\2", text)
def camel(index): return re.sub(r"-(\w)", lambda m: m[1].upper(), index)
def skill(index): return camel(index.removeprefix("skill-"))

# The druid rows 7 and 16 list one cantrip more than the rows after them, while the class text
# grants extra cantrips only at levels 4 and 10. The text wins.
OVERRIDES = {("druid", "cantrips_known"): [2] * 3 + [3] * 6 + [4] * 11}

spells = [{"id": s["index"], "name": s["name"], "level": s["level"], "school": s["school"]["index"],
           "classes": [c["index"] for c in s["classes"]], "action": s["casting_time"] == "Action"} for s in load("Spells")]
spell_id = {s["name"]: s["id"] for s in spells}

def always(text):
    """Reads 'level | spell, spell' rows out of a subclass spell table."""
    text = text.replace("’", "'").replace("Shielf", "Shield")
    text = re.split(r"Prepared Spells\s+3|Spells\s+3", re.sub(r"\s+", " ", text), maxsplit=1)[1]
    rows = re.findall(r"(\d+)?\s*[|/]\s*([^|/]*?)(?=\s*\d+\s*[|/]|\s*$)", "3" + text)
    return {int(level): [spell_id[n.strip()] for n in names.split(",")] for level, names in rows}

def package(option):
    items = option["items"] if option["option_type"] == "multiple" else [option]
    out = []
    for item in items:
        if item["option_type"] == "counted_reference": out.append([item["of"]["index"], item["count"]])
        elif item["option_type"] == "money": out.append(["gp", item["count"]])
        else:
            text = json.dumps(item)
            out.append(["any-tool" if "artisans-tools" in text else "any-instrument" if "musical-instruments" in text
                        else "any-gaming-set" if "gaming-sets" in text else "any-other", 1])
    return out
def packages(owner, index):
    assert len(owner) == 1
    found = [package(o) for o in owner[0]["from"]["options"]]
    # Two structured lists disagree with the sentence they were made from. The sentence wins.
    if index == "sorcerer":
        assert "Spear" in owner[0]["desc"] and found[0][0][0] == "leather-armor"
        found[0][0][0] = "spear"
    if index == "bard":
        assert "Musical Instrument of your choice" in owner[0]["desc"] and "any-instrument" not in dict(found[0])
        found[0].insert(2, ["any-instrument", 1])
    return found

features, levels, subclasses = load("Features"), load("Levels"), load("Subclasses")
number = lambda f: int(f["level"]["index"].rsplit("-", 1)[1])
feature_level = {f["index"]: number(f) for f in features}
classes = {}
for c in load("Classes"):
    cid = c["index"]
    rows = sorted((r for r in levels if r["class"]["index"] == cid and not r.get("subclass")), key=lambda r: r["level"])
    assert [r["level"] for r in rows] == list(range(1, 21))
    assert [r["prof_bonus"] for r in rows] == [2 + i // 4 for i in range(20)]
    casting = [r.get("spellcasting", {}) for r in rows]
    column = lambda key: OVERRIDES.get((cid, key)) or [r.get(key, 0) for r in casting]
    for key in ("cantrips_known", "prepared_spells"):
        assert column(key) == sorted(column(key)), (cid, key)
    resources = {}
    for r in rows:
        for key, value in r.get("class_specific", {}).items():
            if isinstance(value, dict): value = f"{value['dice_count']}d{value['dice_value']}"
            if isinstance(value, (int, str)): resources.setdefault(key, [0] * 20)[r["level"] - 1] = value
    sub, = [s for s in subclasses if s["class"]["index"] == cid]
    sub_features = [f for f in features if (f.get("subclass") or {}).get("index") == sub["index"]]
    table = next((f for f in sub_features if f["index"].endswith("spells") and "Spells table" in f["description"]), None)
    skills, = [p for p in c["proficiency_choices"] if "skill-" in json.dumps(p)]
    classes[cid] = {
        "hitDie": c["hit_die"],
        "skills": {"count": skills["choose"], "from": [skill(o["item"]["index"]) for o in skills["from"]["options"]]},
        "training": [p["index"] for p in c["proficiencies"] if not p["index"].startswith("saving-throw")],
        "cantrips": column("cantrips_known"), "prepared": column("prepared_spells"),
        "slots": [[r.get(f"spell_slots_level_{n}", 0) for n in range(1, 10)] for r in casting] if any(casting) else [],
        "resources": resources,
        "features": sorted(([f["index"], number(f)] for f in features if f["class"]["index"] == cid and not f.get("subclass")), key=lambda f: f[1]),
        # The feature list has the first feat only; the level table says when it repeats.
        "featLevels": [r["level"] for r in rows if any("ability-score-improvement" in f["index"] for f in r["features"])],
        "subclass": {"id": sub["index"], "name": sub["name"], "always": always(table["description"]) if table else {},
                     "features": sorted(([f["index"], number(f)] for f in sub_features), key=lambda f: f[1])},
        "packages": packages(c["starting_equipment_options"], cid),
    }
assert len(classes) == 12

feats = [{"id": f["index"], "name": f["name"], "type": f["type"], "level": (f.get("prerequisites") or {}).get("minimum_level", 0),
          "feature": (f.get("prerequisites") or {}).get("feature_named", ""), "repeatable": bool(f.get("repeatable"))} for f in load("Feats")]
weapons, armor = [], []
for e in load("Equipment"):
    kinds = {k["index"] for k in e["equipment_categories"]}
    if "weapons" in kinds:
        ranged, reach = "ranged-weapons" in kinds, e.get("throw_range") or e.get("range") or {"normal": 5}
        weapons.append({"id": e["index"], "name": e["name"], "dice": e["damage"]["damage_dice"], "martial": "martial-weapons" in kinds,
                        "ranged": ranged, "range": e.get("range", {"normal": 5})["normal"] if ranged else reach["normal"],
                        "properties": [p["index"] for p in e["properties"]],
                        "mastery": e["mastery"]["index"] if isinstance(e["mastery"], dict) else e["mastery"]})
    elif "armor" in kinds:
        ac = e["armor_class"]
        armor.append({"id": e["index"], "name": e["name"], "base": ac["base"], "dex": ac.get("max_bonus", 99) if ac["dex_bonus"] else 0,
                      "kind": "shield" if "shields" in kinds else next(k for k in kinds if k != "armor").split("-")[0]})

traits = {t["index"]: t for t in load("Traits")}
sub = {s["index"]: s for s in load("Subspecies")}
def trait(i, level=1): return {"id": i, "name": traits[i]["name"], "level": level, "description": clean(traits[i]["description"])}
species = [{"id": s["index"], "name": s["name"], "speed": s["speed"],
            "sizes": [s["size"]] if "size" in s else [o["size"] for o in s["size_options"]["from"]["options"]],
            "traits": [trait(t["index"]) for t in s["traits"]],
            "lineages": [{"id": x["index"], "name": sub[x["index"]]["name"],
                          "traits": [trait(t["index"], t["level"]) for t in sub[x["index"]]["traits"]]} for x in s.get("subspecies", [])]}
           for s in load("Species")]
backgrounds = [{"id": b["index"], "name": b["name"], "abilities": [a["index"] for a in b["ability_scores"]],
                "feat": b["feat"]["index"], "note": b["feat"].get("note", ""),
                "skills": [skill(p["index"]) for p in b["proficiencies"] if p["index"].startswith("skill-")],
                "tools": [p["index"].removeprefix("tool-") for p in b["proficiencies"] if p["index"].startswith("tool-")]
                         + (["any-gaming-set"] if b.get("proficiency_choices") else []),
                "packages": packages(b["equipment_options"], b["index"])} for b in load("Backgrounds")]

# Where the structured data falls short of the SRD 5.2.1 text (checked against the document itself).
by_id = lambda items, i: next(x for x in items if x["id"] == i)
by_id(species, "human")["sizes"] = ["Medium", "Small"]
for owner, i in (("dragonborn", "draconic-flight"), ("goliath", "large-form")):
    by_id(by_id(species, owner)["traits"], i)["level"] = 5
by_id(backgrounds, "sage")["note"] = "Wizard"
# Rogues are proficient with martial weapons that are Finesse or Light; the longsword is neither.
classes["rogue"]["training"].remove("longswords")

beasts = [{"id": m["index"], "name": m["name"], "cr": m["challenge_rating"], "fly": "fly" in m["speed"]}
          for m in load("Monsters") if m["type"].lower() == "beast"]

out = pathlib.Path(__file__).resolve().parent.parent / "packages/rules/src/data/srd-5.2-progression.ts"
data = {"classes": classes, "spells": spells, "feats": feats, "weapons": weapons, "armor": armor, "species": species, "backgrounds": backgrounds, "beasts": beasts}
out.write_text("// Generated by scripts/import-srd-progression.py. Do not edit.\n"
               "// SRD 5.2.1 by Wizards of the Coast LLC, CC BY 4.0; see ../SOURCES.md.\n"
               "const progression: unknown = " + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
               + ";\nexport default progression;\n", encoding="utf-8")
print({k: len(v) for k, v in data.items()}, out.stat().st_size, "bytes")
