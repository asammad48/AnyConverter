"""The Kaggle job must not change the figures the author gave. No GPU or model is needed."""
import json
import pathlib
import sys
import types
import unittest

SOURCE = pathlib.Path(__file__).resolve().parents[3] / "scripts" / "toon-kaggle.py"
TEXT = ("Adam deposits 1,000 dollars at 10 percent interest annually. After the first year it is 1,100 dollars, "
        "after the second 1,210 dollars. After five years it is about 1,610.51 dollars, 610.51 of it interest.")


def load(job):
    """The job's functions, without running the job: everything before its last block."""
    sys.modules.setdefault("torch", types.ModuleType("torch"))
    code = SOURCE.read_text(encoding="utf-8").split("\nstories = []\ntry:")[0]
    space = {"__name__": "job"}
    exec(compile(code.replace("json.loads(__JOB__)", repr(job)), str(SOURCE), "exec"), space)
    return space


class Figures(unittest.TestCase):
    def test_own_text_is_the_source_of_truth(self):
        odd = load({"text": TEXT})["odd_figures"]
        for line in ["After five years it is about 1,610.51 dollars.", "That is roughly 1,611 dollars.",
                     "The rate is 10% a year.", "After year 2 it is 1,210 dollars.", "Three friends talk about it."]:
            self.assertEqual(odd(line), [], line)
        self.assertEqual(odd("The rate is 12 percent a year."), [12])
        self.assertEqual(odd("Adam deposits 2,000 dollars."), [2000])
        self.assertEqual(odd("It becomes 1,615.51 dollars."), [1615.51])
        self.assertEqual(odd("Wait 25 years."), [25])
        # A number that is in the text but not as a percentage is still a changed rate.
        self.assertEqual(odd("It grows by 1,000 percent."), [1000])

    def test_figures_box_alone_checks_large_numbers(self):
        odd = load({"facts": "1,000 at 10% a year is 2,594 after 10 years"})["odd_figures"]
        self.assertEqual(odd("After 25 years it is 2,594."), [])
        self.assertEqual(odd("It is 9,999 dollars."), [9999])

    def test_spelled_numbers_are_seen(self):
        odd = load({"text": TEXT})["odd_figures"]
        self.assertEqual(odd("The rate is twelve percent."), [12])
        self.assertEqual(odd("Wait twenty-five years."), [25])
        self.assertEqual(odd("It becomes two thousand five hundred dollars."), [2500])
        for line in ["The rate is ten percent.", "Three friends, one idea, a hundred questions.",
                     "After the first year it is one thousand one hundred dollars."]:
            self.assertEqual(odd(line), [], line)

    def test_chart_figures_are_the_authors(self):
        chart = {"title": "Savings", "names": ["saved", "spent"],
                 "items": [{"label": "May", "value": 1500, "plain": 900}, {"label": "June", "value": 2500, "plain": 800}]}
        job = load({"chart": chart})
        self.assertIn("June: saved 2,500; spent 800", job["figures_given"]())
        self.assertEqual(job["odd_figures"]("In June she saved 2,500."), [])
        self.assertEqual(job["odd_figures"]("In June she saved 7,000."), [7000])
        story = {"beats": [{"line": f"line about years {i}"} for i in range(12)]}
        job["apply_chart"](story, chart)
        drawn = [b["diagram"] for b in story["beats"] if b.get("kind") == "diagram"]
        self.assertTrue(drawn and all(d["names"] == ["saved", "spent"] for d in drawn))

    def test_reasoning_without_a_conclusion_is_usable(self):
        # A real reply from the writer on Kaggle: valid, but it left out "conclusion".
        reply = {"summary": "Sara saves.", "points": [{"claim": f"c{i}", "because": "b"} for i in range(4)],
                 "example": {"setup": "s", "steps": ["a", "b"], "result": "r"}, "mistakes": ["m"]}
        job = load({})
        self.assertTrue(job["logic_ok"](reply))
        self.assertNotIn("Conclusion", job["brief_text"](reply))
        self.assertFalse(job["logic_ok"]({**reply, "points": reply["points"][:3]}))
        self.assertFalse(job["logic_ok"]({**reply, "example": {**reply["example"], "steps": ["a"]}}))
        self.assertFalse(job["logic_ok"]({**reply, "conclusion": 5}))

    def test_nothing_given_nothing_checked(self):
        self.assertEqual(load({})["odd_figures"]("It is 9,999 dollars."), [])

    def test_leftovers_are_reported_to_the_author(self):
        story = {"beats": [{"line": "It is 1,100 dollars."}, {"line": "It is 5,000 dollars."}]}
        warnings = load({"text": TEXT})["figure_warnings"](story)
        self.assertEqual(warnings, ["line 2 has a number you did not give: 5000"])


if __name__ == "__main__":
    unittest.main()
