"""Template composition and deterministic checks of the Kaggle job. No GPU or model is needed."""
import json
import pathlib
import sys
import types
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[3]
SOURCE = ROOT / "scripts" / "toon-kaggle.py"
REGISTRY = json.loads((ROOT / "assets" / "js" / "creative-studio" / "toon" / "templates.json").read_text(encoding="utf-8"))


def load(job):
    sys.modules.setdefault("torch", types.ModuleType("torch"))
    code = SOURCE.read_text(encoding="utf-8").split("\nstories = []\ntry:")[0]
    space = {"__name__": "job"}
    exec(compile(code.replace("json.loads(__JOB__)", repr(job)), str(SOURCE), "exec"), space)
    return space


def template(id_):
    return next(t for t in REGISTRY["templates"] if t["id"].startswith(id_))


class Composition(unittest.TestCase):
    def test_every_template_composes_into_the_prompts(self):
        for t in REGISTRY["templates"]:
            space = load({"topics": ["x"], "template": t})
            self.assertIn(t["name"]["en"], space["MASTER"], t["id"])
            self.assertIn(t["narrative"]["arc"][0], space["MASTER"], t["id"])
            self.assertIn(t["sdxl"]["negative"], space["AVOID"], t["id"])
            self.assertTrue(space["STYLE"].startswith("flat cartoon illustration"), t["id"])
            self.assertIn(t["look"]["world"], space["STYLE"], t["id"])
            self.assertEqual(t["characters"], "required", t["id"])

    def test_without_a_template_nothing_changes(self):
        plain, with_none = load({"topics": ["x"]}), load({"topics": ["x"], "template": None})
        self.assertEqual(plain["MASTER"], with_none["MASTER"])
        self.assertNotIn("Template:", plain["MASTER"])
        self.assertTrue(plain["STYLE"].startswith("flat cartoon"))
        self.assertEqual(plain["template_report"]({"beats": []}, ""), [])


class Narrated(unittest.TestCase):
    def story(self):
        return {"cast": [{"name": "Mia"}, {"name": "Ben"}], "setting": "a bank vault",
                "beats": [{"speaker": "Mia", "line": "Interest is paid on a balance.", "scene": "coins"},
                          {"speaker": "Ben", "line": "Next year it is paid on the larger balance.", "scene": "a vault", "prop": {"name": "coin"}},
                          {"speaker": "Mia", "line": "That is compounding.", "scene": "chart", "kind": "diagram", "diagram": {"type": "line", "items": []}}]}

    def test_character_free_template_has_one_voice_and_nobody_in_front(self):
        space = load({"topics": ["x"], "template": {**template("02A"), "characters": "none"}})
        story = self.story()
        space["template_report"](story, "")
        self.assertEqual([c["name"] for c in story["cast"]], ["Mia"])
        self.assertEqual({b["speaker"] for b in story["beats"]}, {"Mia"})
        self.assertEqual([b["kind"] for b in story["beats"]], ["insert", "insert", "diagram"])
        self.assertNotIn("prop", story["beats"][1])
        self.assertEqual(story["template"]["id"], "02A-financial-motion-graphics")
        self.assertEqual(len(story["sceneMap"]), 3)

    def test_templates_with_characters_keep_the_cast(self):
        space = load({"topics": ["x"], "template": template("19A")})
        story = self.story()
        space["template_report"](story, "")
        self.assertEqual(len(story["cast"]), 2)
        self.assertNotIn("kind", story["beats"][0])


class Arithmetic(unittest.TestCase):
    def test_wrong_sums_are_found(self):
        slips = load({"topics": ["x"]})["arithmetic_slips"]
        self.assertEqual(slips("12 x 4 = 48 and 10% of 200 is 20."), [])
        self.assertEqual(len(slips("12 x 4 = 50")), 1)
        self.assertEqual(len(slips("15% of 200 is 20")), 1)
        self.assertEqual(slips("1,000 + 100 = 1,100"), [])

    def test_compound_series_is_computed_in_code(self):
        series = dict(load({"topics": ["x"]})["compound_series"](1000, 10, 5))
        self.assertEqual(series[5], 1610.51)
        self.assertEqual(series[1], 1100.0)


class Rules(unittest.TestCase):
    def check(self, id_, line, job=None):
        space = load({"topics": ["x"], "template": template(id_), **(job or {})})
        story = {"beats": [{"line": "Compound interest grows balances over many years.", "scene": "a bank"}, {"line": line, "scene": "a bank"}]}
        space["validate_story"](story, "")
        return story["validation"]

    def test_finance_guarantee_blocks(self):
        v = self.check("02A", "This fund is guaranteed to double your money.")
        self.assertFalse(v["verified"])
        self.assertTrue(any("no-guaranteed-returns" in b for b in v["blocking"]))

    def test_medical_dose_blocks(self):
        v = self.check("01C", "Take 500 mg twice a day for the best result.")
        self.assertFalse(v["verified"])

    def test_noncritical_domain_warns_but_does_not_block(self):
        v = self.check("14C", "This is guaranteed to work for everyone.")
        self.assertTrue(v["verified"])

    def test_clean_script_is_verified_and_records_a_ledger(self):
        v = self.check("02A", "Interest is paid on the balance each year.")
        self.assertTrue(v["verified"])
        self.assertIn("note", v["ledger"])
        self.assertLess(v["seconds"], 1)

    def test_repeated_idea_is_reported(self):
        v = self.check("04B", "Compound interest grows balances across many years.")
        self.assertTrue(any("says much the same" in w for w in v["warnings"]))

    def test_wrong_arithmetic_blocks(self):
        v = self.check("04B", "So 12 x 4 = 50 in this example.")
        self.assertFalse(v["verified"])


class DataScenes(unittest.TestCase):
    def setup(self, text):
        space = load({"topics": ["x"], "template": template("02A")})
        space["GROUND"]["text"] = text
        return space

    def test_values_must_come_from_the_source_or_a_calculation(self):
        space = self.setup("1,000 at 10% a year is 2,594 after 10 years.")
        good = {"type": "counter", "title": "Balance", "items": [{"label": "Start", "value": 1000}, {"label": "After ten years", "value": 2594}]}
        self.assertIsNotNone(space["data_scene"](good))
        invented = {"type": "counter", "title": "Balance", "items": [{"label": "Start", "value": 1000}, {"label": "After", "value": 3333}]}
        self.assertIsNone(space["data_scene"](invented))
        derived = {"type": "line", "title": "Balance", "labels": ["Year 1", "Year 2"], "series": [{"name": "Balance", "values": [1100, 1210]}]}
        self.assertIsNotNone(space["data_scene"](derived))

    def test_type_must_be_one_the_template_prefers(self):
        space = self.setup("1,000 and 2,000")
        self.assertIsNone(space["data_scene"]({"type": "equation", "items": [{"label": "1 + 1 = 2"}, {"label": "2 + 2 = 4"}]}))

    def test_equation_steps_are_checked_and_timeline_dates_must_be_in_the_source(self):
        maths = load({"topics": ["x"], "template": template("04B")})
        maths["GROUND"]["text"] = "x"
        self.assertIsNotNone(maths["data_scene"]({"type": "equation", "steps": [{"math": "2x = 6"}, {"math": "x = 3"}]}))
        self.assertIsNone(maths["data_scene"]({"type": "equation", "steps": [{"math": "2x = 6"}, {"math": "x = 4"}]}))
        history = load({"topics": ["x"], "template": template("11A")})
        history["GROUND"]["text"] = "The press appeared in 1440 and spread by 1500."
        ok = {"type": "timeline", "items": [{"label": "1440 first press"}, {"label": "1500 many presses"}]}
        self.assertIsNotNone(history["data_scene"](ok))
        bad = {"type": "timeline", "items": [{"label": "1440 first press"}, {"label": "1999 invented"}]}
        self.assertIsNone(history["data_scene"](bad))


if __name__ == "__main__":
    unittest.main()
