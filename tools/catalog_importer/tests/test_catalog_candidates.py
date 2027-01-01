import csv
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog_candidates import choose_subclasses, csv_candidates, level, flag


def record(name, edition, source="Example core publication", category="published_or_unclassified"):
    return {"name": name, "edition": edition, "source_label": source,
            "source_url": f"https://example.invalid/{name}/{edition}", "category": category}


def group(cls, *subs):
    return {"classes": [{"class_name": cls, "subclasses": [
        {"subclass_name": name, "records": rows} for name, rows in subs]}]}


class Subclasses(unittest.TestCase):
    def test_latest_and_legacy(self):
        data = group("Druid", ("Stars", [record("Stars", "2014"), record("Circle of Stars", "2024")]),
                     ("Wildfire", [record("Wildfire", "2014")]))
        out = choose_subclasses(data)
        self.assertEqual(out["subclass_count"], 2)
        rows = out["classes"][0]["subclasses"]
        self.assertEqual([(r["name"], r["edition"]) for r in rows], [("Circle of Stars", "2024"), ("Wildfire", "2014")])
        self.assertNotIn("records", rows[0])

    def test_rename(self):
        out = choose_subclasses(group("Barbarian",
              ("Totem Warrior", [record("Totem Warrior", "2014")]),
              ("Path of the Wild Heart", [record("Path of the Wild Heart", "2024")])))
        self.assertEqual(out["subclass_count"], 1)
        self.assertEqual(out["classes"][0]["subclasses"][0]["edition"], "2024")

    def test_published_beats_playtest(self):
        out = choose_subclasses(group("Druid", ("Example", [
            record("Example", "2014"), record("Example", "2024", "Unearthed Arcana 70", "unearthed_arcana")])))
        self.assertEqual(out["classes"][0]["subclasses"][0]["edition"], "2014")

    def test_external_does_not_replace_published(self):
        out = choose_subclasses(group("Rogue", ("Example", [
            record("Example", "2014"), record("Example", "2024", "World of Warcraft")])))
        self.assertEqual(out["classes"][0]["subclasses"][0]["edition"], "2014")
        self.assertEqual(out["audit"]["conflicts"][0]["reason"], "newer-external-adaptation-not-selected")

    def test_not_a_subclass(self):
        out = choose_subclasses(group("Blood Hunter (Homebrew)", ("Blood Curse", [record("Blood Curse", "2014")])))
        self.assertEqual(out["subclass_count"], 0)
        self.assertEqual(len(out["audit"]["excluded"]), 1)

    def test_tied_conflict_quarantined(self):
        out = choose_subclasses(group("Druid", ("Example", [
            record("A", "2024"), record("B", "2024")])))
        self.assertEqual(out["subclass_count"], 0)
        self.assertEqual(out["audit"]["conflicts"][0]["reason"], "equal-rank")


class CSV(unittest.TestCase):
    def parse(self, kind, headers, rows):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "input.csv"
            with path.open("w", newline="", encoding="utf-8") as f:
                writer = csv.writer(f)
                writer.writerow(headers)
                writer.writerows(rows)
            return csv_candidates(path, kind, "2024")

    def test_spell_metadata_dedup_and_no_prose(self):
        headers = ["Name", "Level", "Classes", "Ritual", "Concentration", "Details", "Source"]
        row = ["Astral Spark", "Cantrip", "Wizard, Druid", "FALSO", "Yes", "Not for redistribution", "Example"]
        out = self.parse("spells", headers, [row, row])
        self.assertEqual(out["count"], 1)
        self.assertEqual(out["records"][0]["classes"], ["druid", "wizard"])
        self.assertEqual(out["records"][0]["level"], 0)
        self.assertFalse(out["records"][0]["ritual"])
        self.assertNotIn("Not for redistribution", json.dumps(out))

    def test_invalid_and_conflicted_spells(self):
        out = self.parse("spells", ["Name", "Level", "Classes"],
                         [["Example", "1st", "Wizard"], ["Example", "2nd", "Wizard"], ["Bad", "10", "Wizard"]])
        self.assertEqual(out["count"], 0)
        self.assertEqual(len(out["audit"]["errors"]), 1)
        self.assertEqual(len(out["audit"]["conflicts"]), 1)

    def test_feat_candidate_never_automated(self):
        out = self.parse("feats", ["Feat", "Category", "Prerequisite", "Repeatable", "Ability Increase"],
                         [["Example", "General Feat", "Level 4+", "-", "Any"]])
        row = out["records"][0]
        self.assertEqual(row["automation"], "unverified")
        self.assertEqual(row["license"], "unverified")
        self.assertFalse(row["repeatable"])

    def test_level_and_flags(self):
        self.assertEqual(level("9th"), 9)
        self.assertIsNone(flag(""))
        self.assertTrue(flag("(R)"))
        with self.assertRaises(ValueError):
            level("10")


if __name__ == "__main__":
    unittest.main()
