import unittest
import sys
import json
import tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from audit_import import audit_file
from import_wikidot_classes import (
    classify, discover_classes, discover_subclasses, extract_page, is_archived_ua, parse_html,
)

class ImporterTests(unittest.TestCase):
    def test_discovers_classes_from_index(self):
        html = """
        <h2>Classes</h2>
        <a href="/barbarian:main">Barbarian</a>
        <a href="/bard:main">Bard</a>
        <a href="/barbarian:ua">Barbarian (UA1)</a>
        <a href="/fireball">Fireball</a>
        """
        links = discover_classes(parse_html(html), "https://dnd2024.wikidot.com/class:all", "dnd2024.wikidot.com")
        self.assertEqual([x.label for x in links], ["Barbarian", "Bard"])

    def test_does_not_treat_archived_mystic_or_psion_as_classes(self):
        html = """
        <a href="/barbarian">Barbarian</a>
        <a href="/mystic">Mystic</a>
        <a href="/psion">Psion</a>
        """
        links = discover_classes(
            parse_html(html),
            "https://dnd5e.wikidot.com/",
            "dnd5e.wikidot.com",
        )
        self.assertEqual([x.label for x in links], ["Barbarian"])

    def test_does_not_mistake_subclass_routes_for_classes(self):
        html = """
        <a href="/barbarian:main">Barbarian</a>
        <a href="/barbarian:berserker">Path of the Berserker</a>
        <a href="/barbarian:wild-heart">Path of the Wild Heart</a>
        <a href="/bard:main">Bard</a>
        """
        links = discover_classes(
            parse_html(html),
            "https://dnd2024.wikidot.com/class:all",
            "dnd2024.wikidot.com",
        )
        self.assertEqual(
            [(x.label, x.url) for x in links],
            [
                ("Barbarian", "https://dnd2024.wikidot.com/barbarian:main"),
                ("Bard", "https://dnd2024.wikidot.com/bard:main"),
            ],
        )

    def test_subclass_links_only_from_subclass_sections(self):
        html = """
        <h2>Class Features</h2><a href="/barbarian:rage">Rage</a>
        <h2>Barbarian Subclasses</h2>
        <a href="/barbarian:berserker">Path of the Berserker</a>
        <a href="/spell:rage">Rage spell</a>
        """
        items = discover_subclasses(parse_html(html), "https://dnd2024.wikidot.com/barbarian:main", "dnd2024.wikidot.com")
        self.assertEqual([x["name"] for x in items], ["Path of the Berserker"])

    def test_extracts_level_features_and_tables(self):
        html = """
        <h1>Barbarian</h1><p>Source: Player's Handbook</p>
        <table><tr><th>Level</th><th>Features</th></tr><tr><td>1</td><td>Rage</td></tr></table>
        <h3>Level 1: Rage</h3><p>Enter a primal rage.</p>
        <h3>Level 2: Danger Sense</h3><p>Sense danger.</p>
        """
        record = extract_page(html, "https://dnd2024.wikidot.com/barbarian:main", "2024", "class")
        self.assertEqual([f["level"] for f in record["features"]], [1, 2])
        self.assertEqual(len(record["tables"]), 1)
        self.assertEqual(record["progression"][0]["level"], 1)
        self.assertEqual(record["progression"][0]["feature_names"], ["Rage"])
        self.assertEqual(record["source_label"], "Player's Handbook")

    def test_extracts_2014_features_from_plain_headings_and_captioned_table(self):
        html = """
        <h1>Barbarian</h1>
        <table>
          <tr><th colspan="3">The Barbarian</th></tr>
          <tr><th>Level</th><th>Proficiency Bonus</th><th>Features</th></tr>
          <tr><td>1st</td><td>+2</td><td>Rage, Unarmored Defense</td></tr>
          <tr><td>2nd</td><td>+2</td><td>Reckless Attack, Danger Sense</td></tr>
        </table>
        <h3>Rage</h3><p>Fight with primal ferocity.</p>
        <h3>Unarmored Defense</h3><p>Your AC equals ten plus modifiers.</p>
        <h3>Danger Sense</h3><p>You sense nearby danger.</p>
        """
        record = extract_page(html, "https://dnd5e.wikidot.com/barbarian", "2014", "class")
        self.assertEqual([row["level"] for row in record["progression"]], [1, 2])
        self.assertEqual(
            [(feature["level"], feature["name"]) for feature in record["features"]],
            [(1, "Rage"), (1, "Unarmored Defense"), (2, "Danger Sense")],
        )

    def test_extracts_subclass_features_without_inventing_levels(self):
        html = """
        <h1>DND 5th Edition</h1>
        <h2>community wiki</h2><h2>Site Navigation</h2><h2>Create a Page</h2>
        <h2>Spirit Shield</h2><p>At 6th level, you can protect an ally.</p>
        <h2>Consult the Spirits</h2><p>You can cast a spell once per rest.</p>
        """
        record = extract_page(html, "https://dnd5e.wikidot.com/barbarian:ancestral-guardian", "2014", "subclass")
        self.assertEqual(
            [(feature["name"], feature["level"]) for feature in record["features"]],
            [("Spirit Shield", 6), ("Consult the Spirits", None)],
        )
        self.assertIn("protect an ally", record["features"][0]["description"])

    def test_extracts_plural_sources_label(self):
        html = """
        <h1>Monk: Way of the Sun Soul</h1>
        <p>Sources: Sword Coast Adventurer's Guide, Xanathar's Guide to Everything</p>
        <h2>Radiant Sun Bolt</h2><p>You gain a ranged attack.</p>
        """
        record = extract_page(html, "https://dnd5e.wikidot.com/monk:sun-soul", "2014", "subclass")
        self.assertEqual(
            record["source_label"],
            "Sword Coast Adventurer's Guide, Xanathar's Guide to Everything",
        )

    def test_subclass_level_inference_handles_common_opening_phrases(self):
        html = """
        <h1>Path of the Ancestral Guardian</h1>
        <h2>Ancestral Protectors</h2>
        <p>Starting when you choose this path at 3rd level, spirits appear.</p>
        <h2>Spirit Shield</h2><p>At 6th level, you can protect an ally.</p>
        <h2>Consult the Spirits</h2><p>By 10th level, you can cast a spell.</p>
        <h2>Ancestor's Vengeance</h2><p>14th-Level Path Feature. You retaliate.</p>
        """
        record = extract_page(html, "https://dnd5e.wikidot.com/barbarian:ancestral-guardian", "2014", "subclass")
        self.assertEqual(
            [(feature["name"], feature["level"]) for feature in record["features"]],
            [("Ancestral Protectors", 3), ("Spirit Shield", 6),
             ("Consult the Spirits", 10), ("Ancestor's Vengeance", 14)],
        )

    def test_subclass_level_inference_handles_level_plus_and_later_cue(self):
        html = """
        <h1>Mage of Lorehold</h1>
        <h2>Lorehold Spells</h2>
        <p>Level 1+ Mage of Lorehold Feature. You learn additional spells.</p>
        <h2>Spirit Seeker</h2>
        <p>Yours is a path that seeks attunement with nature. At 3rd level, you gain this feature.</p>
        """
        record = extract_page(html, "https://dnd5e.wikidot.com/barbarian:spirit-seeker", "2014", "subclass")
        self.assertEqual(
            [(feature["name"], feature["level"]) for feature in record["features"]],
            [("Lorehold Spells", 1), ("Spirit Seeker", 3)],
        )

    def test_2024_subclass_skips_site_chrome_and_empty_headings(self):
        html = """
        <h1>D&amp;D 5e (2024)</h1>
        <h2>5th Edition 2024 Content</h2><p>or Toggle navigation Menu</p>
        <h2>Alchemist Spells</h2>
        <h2>Experimental Elixir</h2>
        <p>At 3rd level, you can magically create an elixir.</p>
        """
        record = extract_page(html, "https://dnd2024.wikidot.com/artificer:alchemist", "2024", "subclass")
        self.assertEqual(
            [(feature["name"], feature["level"]) for feature in record["features"]],
            [("Experimental Elixir", 3)],
        )

    def test_audit_detects_archived_ua_by_issue_number(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "classes-2014.json"
            path.write_text(json.dumps({
                "edition": "2014",
                "classes": [],
                "subclasses": [{
                    "name": "Old subclass",
                    "source_label": "Unearthed Arcana 66 - Fighter, Rogue, Wizard",
                    "source_url": "https://dnd5e.wikidot.com/barbarian:old",
                    "features": [],
                }],
                "failures": [],
            }), encoding="utf-8")
            report = audit_file(path)
        self.assertEqual(len(report["old_ua_retained"]), 1)
        self.assertEqual(report["old_ua_retained"][0]["ua_issue"], 66)

    def test_classifies_ua_and_homebrew(self):
        self.assertEqual(classify("Psion (UA5)"), "unearthed_arcana_archived")
        self.assertEqual(classify("Blood Hunter (Homebrew)"), "homebrew")

    def test_archives_only_ua_explicitly_dated_before_2020(self):
        self.assertTrue(is_archived_ua("Unearthed Arcana 2017: Starter Spells"))
        self.assertTrue(is_archived_ua("UA 2019"))
        self.assertFalse(is_archived_ua("Unearthed Arcana 2020"))
        self.assertFalse(is_archived_ua("Unearthed Arcana: no date"))
        self.assertTrue(is_archived_ua("Unearthed Arcana 66 - Fighter, Rogue, Wizard"))
        self.assertFalse(is_archived_ua("Unearthed Arcana 67 - Subclasses, Part 1"))
        self.assertFalse(is_archived_ua("UA83 - Giant Options"))
        self.assertEqual(classify("Subclass", "Unearthed Arcana 2018"), "unearthed_arcana_archived")
        self.assertEqual(classify("Subclass", "Unearthed Arcana 2021"), "unearthed_arcana")
        self.assertEqual(classify("Subclass", "Unearthed Arcana 66"), "unearthed_arcana_archived")
        self.assertEqual(classify("Subclass", "Unearthed Arcana 67"), "unearthed_arcana")

    def test_skips_archived_ua_subclass_sections(self):
        html = """
        <h2>Unearthed Arcana 2018</h2>
        <a href="/barbarian:old-path">Old Path</a>
        <h2>Unearthed Arcana 2021</h2>
        <a href="/barbarian:new-path">New Path</a>
        """
        items = discover_subclasses(
            parse_html(html), "https://dnd5e.wikidot.com/barbarian", "dnd5e.wikidot.com"
        )
        self.assertEqual([item["name"] for item in items], ["New Path"])


    def test_extracts_2024_class_features_table(self):
        html = """
        <h1>Fighter</h1>
        <table>
          <tr><th>Level</th><th>Proficiency Bonus</th><th>Class Features</th></tr>
          <tr><td>1</td><td>+2</td><td>Fighting Style, Second Wind</td></tr>
          <tr><td>2</td><td>+2</td><td>Action Surge</td></tr>
        </table>
        <h3>Level 1: Fighting Style</h3><p>Choose a style.</p>
        """
        record = extract_page(html, "https://dnd2024.wikidot.com/fighter:main", "2024", "class")
        self.assertEqual([row["level"] for row in record["progression"]], [1, 2])
        self.assertEqual(record["progression"][0]["feature_names"], ["Fighting Style", "Second Wind"])

    def test_published_subclass_wins_over_ua_duplicate(self):
        html = """
        <h2>Published Subclasses</h2>
        <a href="/barbarian:beast">Path of the Beast</a>
        <h2>Unearthed Arcana</h2>
        <a href="/barbarian:beast-ua">Path of the Beast</a>
        """
        items = discover_subclasses(parse_html(html), "https://dnd5e.wikidot.com/barbarian", "dnd5e.wikidot.com")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["url"], "https://dnd5e.wikidot.com/barbarian:beast")

    def test_published_subclass_wins_over_renamed_ua_alias(self):
        html = """
        <h2>Published Subclasses</h2>
        <a href="/cleric:peace">Peace</a>
        <h2>Unearthed Arcana 68</h2>
        <a href="/cleric:unity-ua">Unity</a>
        """
        items = discover_subclasses(
            parse_html(html), "https://dnd5e.wikidot.com/cleric", "dnd5e.wikidot.com"
        )
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["name"], "Peace")
        self.assertEqual(items[0]["url"], "https://dnd5e.wikidot.com/cleric:peace")

    def test_archived_ua_only_section_does_not_trigger_fallback(self):
        html = """
        <h2>Unearthed Arcana 2018</h2>
        <a href="/barbarian:old-path">Old Path</a>
        """
        items = discover_subclasses(
            parse_html(html), "https://dnd5e.wikidot.com/barbarian", "dnd5e.wikidot.com"
        )
        self.assertEqual(items, [])

if __name__ == "__main__":
    unittest.main()
