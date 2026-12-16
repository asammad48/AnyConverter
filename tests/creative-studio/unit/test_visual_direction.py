"""Visual direction, symbolic checks, image checks and data-scene validation in scripts/toon-kaggle.py (no GPU)."""
import json, re, sys, unittest, importlib.util, os, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
REGISTRY = json.loads((ROOT / "assets/js/creative-studio/toon/templates.json").read_text(encoding="utf-8"))


def load(template_id, extra=None, text=""):
    """Imports the Kaggle script's helper section with a job, by extracting source up to the model-loading code."""
    source = (ROOT / "scripts/toon-kaggle.py").read_text(encoding="utf-8")
    template = next(t for t in REGISTRY["templates"] if t["id"].startswith(template_id)) if template_id else None
    job = {"topics": ["t"], "seed": 1, "text": text, "template": template, "visual": {k: REGISTRY[k] for k in ("moods", "profiles", "limits")} | {"gradeBounds": REGISTRY["gradeBounds"], "protectBounds": REGISTRY["protectBounds"]}} | (extra or {})
    return source, job


class Env:
    pass


def namespace(template_id, extra=None, text=""):
    source, job = load(template_id, extra, text)
    cut = source.index("def write_stories")
    head = source[:cut]
    head = head.replace("import torch", "torch = None").replace("import transformers", "")
    ns = {"__name__": "kaggle_under_test"}
    with tempfile.TemporaryDirectory() as folder:
        old = os.getcwd()
        os.chdir(folder)
        try:
            ns["__JOB__"] = json.dumps(job)
            exec(compile(head, "toon-kaggle.py", "exec"), ns)
        finally:
            os.chdir(old)
    return ns


class VisualTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        try:
            cls.fin = namespace("02A")
            cls.fin["GROUND"]["text"] = "Start with $1,000. Interest is 10% a year, compounded annually. After 5 years simple gives $1,500 and compound gives $1,610.51. After 10 years simple gives $2,000 and compound gives $2,593.74."
        except Exception as error:  # the script's top section needs its job and model imports
            raise unittest.SkipTest(f"cannot import script helpers: {error}")

    def test_profile_defaults_to_original_settings_without_template(self):
        ns = namespace(None)
        self.assertEqual(ns["PROFILE"], {"steps": 20, "guidance": 6.5, "width": 768, "height": 1344})

    def test_profile_is_bounded(self):
        ns = namespace("02A", {"quality": "high"})
        self.assertLessEqual(ns["PROFILE"]["steps"], 40)
        self.assertGreaterEqual(ns["PROFILE"]["width"], 512)
        evil = namespace("02A", {"quality": "ultra"})
        self.assertEqual(evil["PROFILE"]["steps"], 20)

    def test_protected_domains_stay_near_neutral(self):
        medical = namespace("01A")
        grade = medical["grade_for"]("sad")
        self.assertGreaterEqual(grade["saturation"], 0.93)
        self.assertLessEqual(abs(grade["temperature"]), 4)
        history = namespace("11A")
        self.assertLess(history["grade_for"]("solemn")["saturation"], 0.95)

    def test_intensity_scales_the_shift(self):
        low = namespace("11A", {"intensity": "low"})["grade_for"]("sad")
        high = namespace("11A", {"intensity": "high"})["grade_for"]("sad")
        self.assertGreater(low["brightness"], high["brightness"])

    def test_looks_use_allowed_moods_only_and_smooth(self):
        ns = namespace("11A")
        story = {"beats": [{"line": "a", "kind": "insert", "scene": "x"} for _ in range(4)]}
        ns["apply_looks"](story, [{"line": 1, "mood": "celebratory"}, {"line": 2, "mood": "solemn", "shot": "wide", "space": "left"}, {"line": 3, "mood": "tense", "shot": "evil"}, {"line": 99, "mood": "sad"}])
        allowed = ns["TEMPLATE"]["look"]["allowedMoods"]
        for beat in story["beats"]:
            self.assertIn(beat["look"]["mood"], allowed)
            self.assertIn(beat["look"]["shot"], ns["SHOTS"])
        self.assertEqual(story["beats"][1]["look"]["space"], "left")
        self.assertEqual(story["beats"][2]["look"]["shot"], "close-up")  # invalid shot falls back
        for a, b in zip(story["beats"], story["beats"][1:]):
            for key, limit in ns["STEP_LIMIT"].items():
                self.assertLessEqual(abs(a["look"]["grade"][key] - b["look"]["grade"][key]), limit + 1e-9)

    def test_mood_off_uses_default(self):
        ns = namespace("11A", {"mood": False})
        story = {"beats": [{"line": "a", "kind": "insert", "scene": "x"}]}
        ns["apply_looks"](story, [{"line": 1, "mood": "tense"}])
        self.assertEqual(story["beats"][0]["look"]["mood"], ns["TEMPLATE"]["look"]["defaultMood"])

    def test_scene_prompts_differ_between_templates_in_one_domain(self):
        prompts = set()
        for tid in ("02A", "02B", "02C"):
            ns = namespace(tid)
            story = {"setting": "a desk"}
            beat = {"scene": "coins stacked", "kind": "insert", "look": {"mood": "neutral", "shot": "medium", "space": "lower"}}
            prompts.add(ns["scene_prompt"](story, beat))
        self.assertEqual(len(prompts), 3)

    def test_negative_forbids_text_in_images(self):
        ns = namespace("02A")
        self.assertIn("formulas", ns["scene_negative"]({}))

    def test_equation_verification_catches_false_steps(self):
        v = self.fin["verify_equation_chain"]
        good = [{"math": "x^{2} - 5x + 6 = 0"}, {"math": "(x - 2)(x - 3) = 0"}, {"math": "x = 2 \\quad \\text{or} \\quad x = 3"}]
        self.assertTrue(v(good, {"math": "2^{2} - 5 \\cdot 2 + 6 = 0"})[0])
        bad = [{"math": "x^{2} - 5x + 6 = 0"}, {"math": "(x - 2)(x - 3) = 0"}, {"math": "x = 2 \\quad \\text{or} \\quad x = 4"}]
        self.assertFalse(v(bad)[0])
        self.assertFalse(v(good, {"math": "2^{2} - 5 \\cdot 2 + 6 = 1"})[0])

    def test_unreadable_math_is_not_verified(self):
        ok, notes = self.fin["verify_equation_chain"]([{"math": "\\int x dx = 1"}, {"math": "x = 1"}])
        self.assertFalse(ok)

    def test_binary_search_replay(self):
        v = self.fin["verify_binary_search"]
        arr = [1, 3, 5, 7, 9, 11, 13, 15]
        good = [{"lo": 0, "hi": 7, "mid": 3}, {"lo": 4, "hi": 7, "mid": 5}]
        self.assertTrue(v(arr, 11, good))
        self.assertFalse(v(arr, 11, [{"lo": 0, "hi": 7, "mid": 4}]))
        self.assertFalse(v([3, 1, 2], 1, [{"lo": 0, "hi": 2, "mid": 1}]))

    def test_image_flags_detect_bad_pictures(self):
        from PIL import Image
        ns = self.fin
        dark = ns["image_flags"](ns["image_metrics"](Image.new("RGB", (192, 336), (3, 3, 3))))
        self.assertIn("too dark", dark)
        flat = ns["image_flags"](ns["image_metrics"](Image.new("RGB", (192, 336), (128, 128, 128))))
        self.assertIn("flat, no contrast", flat)
        self.assertIn("blurry", flat)
        self.assertEqual(ns["image_flags"]({"brightness": .5, "contrast": .2, "saturation": .4, "highlights": 0, "shadows": 0, "sharpness": 50}, (768, 1344), (768, 1344)), [])
        self.assertIn("wrong aspect ratio", ns["image_flags"]({"brightness": .5, "contrast": .2, "saturation": .4, "highlights": 0, "shadows": 0, "sharpness": 50}, (768, 768), (768, 1344)))

    def test_check_pictures_flags_missing_and_corrupt(self):
        from PIL import Image, ImageDraw
        ns = self.fin
        with tempfile.TemporaryDirectory() as folder:
            old = os.getcwd(); os.chdir(folder)
            try:
                img = Image.new("RGB", (768, 1344), (200, 210, 220)); d = ImageDraw.Draw(img)
                for i in range(0, 1344, 40):
                    d.rectangle([i % 700, i, i % 700 + 60, i + 20], fill=(20 + i % 200, 90, 120))
                img.save("ok.jpg")
                Path("bad.jpg").write_bytes(b"not an image")
                story = {"beats": [{"image": "ok.jpg"}, {"image": "bad.jpg"}, {"image": "missing.jpg"}]}
                bad = ns["check_pictures"](story)
            finally:
                os.chdir(old)
        self.assertEqual(bad, [1, 2])

    def test_data_scene_rejects_invented_figures(self):
        ns = self.fin
        item = {"type": "counter", "title": "Balance", "currency": "USD", "items": [{"label": "Start", "value": 1000}, {"label": "Year 10", "value": 2593.74}]}
        self.assertIsNotNone(ns["data_scene"](item))
        item["items"][1]["value"] = 3100
        self.assertIsNone(ns["data_scene"](item))

    def test_waterfall_must_add_up(self):
        ns = namespace("02C")
        ns["GROUND"]["text"] = "Revenue 500 thousand. Costs 320 thousand. Tax 45 thousand. Cash 135 thousand."
        ok = {"type": "waterfall", "title": "Cash", "items": [{"label": "Revenue", "value": 500, "kind": "total"}, {"label": "Costs", "value": -320, "kind": "delta"}, {"label": "Tax", "value": -45, "kind": "delta"}, {"label": "Cash", "value": 135, "kind": "total"}]}
        self.assertIsNotNone(ns["data_scene"](ok))
        ok["items"][3]["value"] = 140
        self.assertIsNone(ns["data_scene"](ok))

    def test_capability_report(self):
        ns = namespace("02A")
        story = {"beats": [{"kind": "diagram", "diagram": {"type": "counter"}}]}
        report = ns["capability_report"](story)
        self.assertEqual(report["missing"], ["growth"])
        self.assertFalse(report["ok"])

    def test_director_reply_drives_looks_and_data_scenes(self):
        ns = namespace("02A")
        ns["GROUND"]["text"] = "Start with 1,000 dollars at 10 percent a year. After 10 years simple gives 2,000 and compound gives 2,593.74."
        reply = json.dumps({
            "ambience": "indoor", "inserts": [], "diagrams": [], "props": [],
            "data": [{"line": 3, "type": "growth", "title": "Compound vs simple", "currency": "USD", "names": ["compound", "simple"],
                      "items": [{"label": "Start", "value": 1000, "plain": 1000}, {"label": "10 years", "value": 2593.74, "plain": 2000}]},
                     {"line": 5, "type": "counter", "title": "Invented", "items": [{"label": "a", "value": 1000}, {"label": "b", "value": 4242}]}],
            "looks": [{"line": n, "mood": "confident" if n < 5 else "not-a-mood", "shot": "wide", "space": "upper"} for n in range(1, 9)]})
        ns["reply_to"] = lambda *args, **kwargs: reply
        story = {"beats": [{"line": f"line {n} says something", "scene": "a desk"} for n in range(1, 9)]}
        ns["direct_story"](None, None, story, 1)
        kinds = [b.get("diagram", {}).get("type") for b in story["beats"]]
        self.assertEqual(kinds[2], "growth")
        self.assertIsNone(kinds[4], "a scene with an invented figure is dropped")
        self.assertTrue(all(b["look"]["mood"] in ns["TEMPLATE"]["look"]["allowedMoods"] for b in story["beats"]))
        self.assertEqual(story["beats"][0]["look"]["mood"], "confident")
        self.assertEqual(story["beats"][6]["look"]["mood"], ns["TEMPLATE"]["look"]["defaultMood"])

    def test_director_failure_still_gives_every_line_a_look(self):
        ns = namespace("02A")
        ns["reply_to"] = lambda *args, **kwargs: "not json at all"
        story = {"beats": [{"line": "a line", "scene": "x"} for _ in range(6)]}
        ns["direct_story"](None, None, story, 1)
        self.assertTrue(all("look" in b for b in story["beats"]))

    def library_ns(self, template):
        ns = namespace(template)
        ns["VISUAL"].update(libraries=REGISTRY["libraries"], gazetteer=REGISTRY["gazetteer"])
        ns["GROUND"]["text"] = "x"
        return ns

    def test_library_scenes_accept_only_library_names(self):
        ns = self.library_ns("12A")
        ok = ns["data_scene"]({"type": "map", "title": "Route", "route": ["Rome", "Cairo"], "highlight": ["Italy"]})
        self.assertEqual(ok["route"], ["Rome", "Cairo"])
        self.assertIsNone(ns["data_scene"]({"type": "map", "route": ["Rome", "Atlantis"]}))
        self.assertIsNone(ns["data_scene"]({"type": "map", "highlight": ["Narnia"]}))
        # coordinates the model adds are not carried into the scene
        carried = ns["data_scene"]({"type": "map", "route": ["Rome", "Cairo"], "lat": 1, "lon": 2})
        self.assertNotIn("lat", carried)
        med = self.library_ns("01A")
        self.assertIsNotNone(med["data_scene"]({"type": "anatomy", "highlight": ["heart"], "flow": "circulation"}))
        self.assertIsNone(med["data_scene"]({"type": "anatomy", "highlight": ["spleen-of-doom"]}))
        self.assertIsNone(med["data_scene"]({"type": "anatomy", "flow": "teleport", "highlight": ["heart"]}))
        eng = self.library_ns("07B")
        self.assertIsNotNone(eng["data_scene"]({"type": "exploded", "assembly": "piston", "highlight": ["piston"]}))
        self.assertIsNone(eng["data_scene"]({"type": "exploded", "assembly": "rocket"}))
        fit = self.library_ns("13B")
        self.assertIsNotNone(fit["data_scene"]({"type": "pose", "sequence": ["stand", "squat"], "highlight": ["knee"]}))
        self.assertIsNone(fit["data_scene"]({"type": "pose", "sequence": ["backflip"]}))

    def test_designed_flow_scene(self):
        ns = self.library_ns("05B")
        self.assertIsNotNone(ns["data_scene"]({"type": "flow", "title": "Descale", "items": [{"label": "Fill kettle"}, {"label": "Boil it"}]}))
        self.assertIsNone(ns["data_scene"]({"type": "flow", "items": [{"label": "only one"}]}))

    def test_director_delivers_every_required_scene_of_a_short_script(self):
        """Seen in a real run: 7 lines, counter and growth required, and only a picture flow came back."""
        ns = self.library_ns("02A")
        lines = ["Let us see how $1,000 grows with compound interest.", "Interest is added back to the original amount.",
                 "So $1,000 at 10% interest becomes $1,100 after the first year.", "In the second year it becomes $1,210.",
                 "After ten years, it grows to $2,593.74.", "Without compounding, it would only be $2,000 after ten years.",
                 "Compound interest helps savings grow."]
        ns["GROUND"]["text"] = " ".join(lines) + " 1,000 dollars 10 percent ten years"
        story = {"setting": "a desk", "beats": [{"line": l, "scene": "coins", "kind": "insert"} for l in lines]}
        first = {"diagrams": [{"line": 4, "type": "flow", "title": "Growth", "items": [{"label": "Year 1", "scene": "coins"}, {"label": "Year 2", "scene": "more coins"}]}]}
        second = {"data": [
            {"line": 3, "type": "counter", "title": "First year", "items": [{"label": "Start", "value": 1000}, {"label": "Year 1", "value": 1100}]},
            {"line": 5, "type": "growth", "title": "Ten years", "names": ["compound", "simple"], "items": [{"label": "Start", "value": 1000, "plain": 1000}, {"label": "Year 10", "value": 2593.74, "plain": 2000}]}]}
        replies, asked = [first, second], []
        def fake(tokenizer, model, chat, seed, temperature):
            asked.append(chat[0]["content"])
            return json.dumps(replies.pop(0))
        ns["reply_to"] = fake
        ns["direct_story"](None, None, story, 7)
        self.assertEqual(len(asked), 2)
        self.assertIn('"data"', asked[0])
        delivered = {b["diagram"]["type"] for b in story["beats"] if b.get("diagram")}
        self.assertTrue({"counter", "growth"} <= delivered, delivered)

    def test_figures_from_the_topic_can_be_charted(self):
        """Seen in a real run: the encyclopedia text had none of the author's figures, so every chart was refused."""
        ns = self.library_ns("02A")
        scene = {"type": "counter", "title": "First year", "items": [{"label": "Start", "value": 1000}, {"label": "Ten years", "value": 2593.74}]}
        ns["GROUND"]["text"] = "Compound interest is interest paid on interest."
        self.assertIsNone(ns["data_scene"](scene))
        ns["GROUND"]["text"] = "how compound interest grows 1,000 dollars at 10 percent a year over 10 years\nCompound interest is interest paid on interest."
        self.assertIsNotNone(ns["data_scene"](scene))

    def test_registry_blocks_unsupported_templates(self):
        blocked = {t["id"][:3] for t in REGISTRY["templates"] if t["status"] == "blocked"}
        self.assertEqual(blocked, set(), "every required primitive now exists")
        self.assertTrue({"01A", "10C", "12A", "13B"} <= {t["id"][:3] for t in REGISTRY["templates"] if t["requires"]})
        for t in REGISTRY["templates"]:
            self.assertEqual(bool(t["blockedBy"]), t["status"] == "blocked")


if __name__ == "__main__":
    unittest.main()
