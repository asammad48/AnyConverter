"""Writes the grade the Kaggle script would compute for every template and allowed mood, for the fixture bundles."""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent / "unit"))
import test_visual_direction as t

out = {}
for template in t.REGISTRY["templates"]:
    ns = t.namespace(template["id"][:3])
    out[template["id"]] = {mood: ns["grade_for"](mood) for mood in template["look"]["allowedMoods"]}
json.dump(out, open(sys.argv[1], "w"), indent=1)
print(f"grades for {len(out)} templates")
