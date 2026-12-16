"""Measured false positives and negatives of the deterministic script checks on hand-constructed cases.
The cases are small and written by the same author as the checks, so the result is a regression guard and a
statement of what the checks can see, not an estimate of accuracy on real model output."""
import json, os, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import test_visual_direction as t

RESULT = os.environ.get("VALIDATION_RESULT")
HEAD = "The idea is shown with a hypothetical example, and interest is added annually."

# (name, template, source, lines, should_be_flagged, the word the note must contain)
CASES = [
    ("contradicting rate", "02A", "Rate is 5 percent. Rate is 6 percent.", ["The interest rate is 5 percent a year.", "The interest rate is 6 percent a year."], True, "contradicts"),
    ("years out of order (later)", "11A", "1440 1500", ["Printing began in 1500 and later Gutenberg built his press in 1440."], True, "order of the years"),
    ("years out of order (before)", "11A", "1440 1500", ["Gutenberg printed in 1500, before the press of 1440 existed."], True, "order of the years"),
    ("shares above the whole", "02A", "50 30 40", ["Housing takes 50 percent, food 30 percent and savings 40 percent of the total."], True, "more than the whole"),
    ("rate written as money", "02A", "5", ["The interest rate is $5 each year."], True, "rate is written"),
    ("wrong arithmetic", "02A", "12 4 50", ["So 12 x 4 = 50 in this example."], True, "arithmetic"),
    ("guaranteed return", "02A", "", ["This investment is guaranteed to grow every year."], True, "promises"),
    ("same point twice", "02A", "", ["Compound interest earns interest on earlier interest every year.", "Compound interest means earning interest on earlier interest every year."], True, "same"),
    ("same figures again", "02A", "1000 1100", ["Start with 1000 dollars and reach 1100 dollars.", "Again, 1000 dollars becomes 1100 dollars."], True, "repeats the figures"),
    ("missing assumptions", "02A", "5", ["At 5 percent interest you earn money on your savings."], True, "assumption"),
    ("fine: staged balances", "02A", "1000 10 1610.51 2593.74", [HEAD, "After 5 years the balance is 1610.51 dollars.", "After 10 years the balance is 2593.74 dollars."], False, ""),
    ("fine: changing rate by year", "02A", "5 6", [HEAD, "The rate is 5 percent in year one and 6 percent in year two."], False, ""),
    ("fine: shares total 100", "02A", "40 20 15 25", [HEAD, "Housing takes 40 percent, food 20 percent, savings 15 percent and other costs 25 percent of the total."], False, ""),
    ("fine: years in order", "11A", "1440 1500", ["Gutenberg developed movable type in 1440, and later the press spread by 1500."], False, ""),
    ("fine: plain narration", "02A", "", [HEAD, "A larger balance earns more interest the next year."], False, ""),
]


def run(template, source, lines):
    ns = t.namespace(template)
    ns["GROUND"]["text"] = source
    ns["JOB"]["text"] = None
    story = {"beats": [{"line": line} for line in lines]}
    return ns["validate_story"](story, source), story


class Benchmark(unittest.TestCase):
    def test_cases(self):
        rows, fp, fn = [], 0, 0
        for name, template, source, lines, bad, word in CASES:
            found, story = run(template, source, lines)
            hit = [note for note in found if word in note] if bad else found
            if bad and not hit:
                fn += 1
            if not bad and found:
                fp += 1
            rows.append({"case": name, "expectedFlag": bad, "flagged": bool(found), "notes": found, "critical": story["validation"]["blocking"]})
        summary = {"cases": len(CASES), "shouldFlag": sum(c[4] for c in CASES), "shouldPass": sum(not c[4] for c in CASES), "falseNegatives": fn, "falsePositives": fp, "rows": rows,
                   "limits": "Constructed by the check's author; says nothing about real model output. A claim in plain words with no number is not tested here."}
        if RESULT:
            Path(RESULT).write_text(json.dumps(summary, indent=1))
        self.assertEqual((fn, fp), (0, 0), json.dumps(rows, indent=1))

    def test_ledger_kinds(self):
        found, story = run("02A", "Start with 1000 dollars at 10 percent.", ["Suppose you start with 1000 dollars.", "The rate is 10 percent a year.", "The balance reaches 7777 dollars."])
        kinds = [c["kind"] for c in story["validation"]["ledger"]["claims"]]
        self.assertEqual(kinds[0], "hypothetical")
        self.assertEqual(kinds[2], "unsupported")


if __name__ == "__main__":
    unittest.main()
