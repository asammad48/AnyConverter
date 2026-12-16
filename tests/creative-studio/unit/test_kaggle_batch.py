"""The batch driver: one model load for several template videos, each with its own template. No GPU, no network."""
import base64, json, os, pathlib, sys, tempfile, types, unittest
from unittest import mock

ROOT = pathlib.Path(__file__).resolve().parents[3]
REGISTRY = json.loads((ROOT / "assets/js/creative-studio/toon/templates.json").read_text(encoding="utf-8"))
FAKES = '''
import types as _t
def fetch_painter():
    return _t.SimpleNamespace(join=lambda: None)
def load_writer():
    SHARED.append("writer"); return (None, None, "fake")
def write_stories():
    load_writer()
    topic = JOB["topics"][0]
    if topic == "broken":
        raise RuntimeError("no script")
    return [{"topic": topic, "title": TEMPLATE["id"], "style": STYLE, "beats": [{"line": "a"}]}]
def load_painters():
    SHARED.append("painters"); return ["pipe"]
def paint(stories):
    pipes = load_painters(); pipes.clear()
    for n, story in enumerate(stories):
        if story.get("error"):
            continue
        story["beats"][0]["image"] = f"story{n}-beat0.jpg"
'''


class Batch(unittest.TestCase):
    def test_three_videos_one_load_each(self):
        shared = []
        source = (ROOT / "scripts/toon-kaggle.py").read_text(encoding="utf-8").replace("\r\n", "\n")
        head, tail = source.split("\nstories = []\ntry:")
        import builtins
        builtins.SHARED = shared
        source = head + FAKES + "\nstories = []\ntry:" + tail
        pick = lambda key: next(t for t in REGISTRY["templates"] if t["id"].startswith(key))
        jobs = [{"topics": [topic], "seed": 7, "template": pick(key)} for topic, key in (("food", "03C"), ("broken", "02A"), ("heart", "01A"))]
        batch = {"jobs": jobs, "source": base64.b64encode(source.encode()).decode()}
        driver = (ROOT / "scripts/toon-kaggle-batch.py").read_text(encoding="utf-8").replace("__JOB__", repr(json.dumps(batch)))
        here = os.getcwd()
        with tempfile.TemporaryDirectory() as folder, mock.patch.dict(sys.modules, {"torch": mock.MagicMock()}):
            os.chdir(folder)
            try:
                exec(compile(driver, "driver", "exec"), {"__name__": "driver"})
                stories = json.load(open("stories.json"))
            finally:
                os.chdir(here)
                del builtins.SHARED
        self.assertEqual(shared.count("painters"), 1)
        self.assertEqual(stories[0]["beats"][0]["image"], "story0-beat0.jpg")
        self.assertIn("Writing failed", stories[1]["error"])
        self.assertEqual(stories[2]["beats"][0]["image"], "story2-beat0.jpg")
        self.assertIn(pick("03C")["look"]["world"], stories[0]["style"])
        self.assertIn(pick("01A")["look"]["world"], stories[2]["style"])


if __name__ == "__main__":
    unittest.main()
