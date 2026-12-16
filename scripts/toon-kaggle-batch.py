"""Several template videos in one Kaggle job, so each model is loaded once.

The job is {"jobs": [one toon-kaggle.py job per video], "source": base64 of toon-kaggle.py}. Every video gets its own
copy of that script's definitions, because a template is fixed when the script is read; the writer and the painters
are shared between the copies. stories.json lists the videos in the order of the jobs, and video n's pictures are
named story<n>-*.jpg. A video that fails is recorded with its error and the others carry on.
Run by scripts/toon-shorts.js --batch=<file>.
"""
import base64
import gc
import json
import time
import traceback

import torch

BATCH = json.loads(__JOB__)
SOURCE = base64.b64decode(BATCH["source"]).decode("utf-8")
DEFINITIONS = SOURCE.split("\nstories = []\ntry:")[0]
JOBS = BATCH["jobs"]
STARTED = time.time()


def clock(stage):
    print(f"[batch {(time.time() - STARTED) / 60:.1f} min] {stage}", flush=True)


def space_for(job):
    space = {"__name__": "toon_job"}
    text = DEFINITIONS.replace("__" + "JOB__", repr(json.dumps(job)), 1)
    exec(compile(text, "toon-kaggle.py", "exec"), space)
    return space


def save(stories):
    with open("stories.json", "w") as out:
        json.dump(stories, out, indent=1)


spaces = [space_for(job) for job in JOBS]
stories = [{"topic": job["topics"][0], "error": "not written"} for job in JOBS]
save(stories)
fetching = spaces[0]["fetch_painter"]()

writer = spaces[0]["load_writer"]()
clock("writer loaded")
for n, space in enumerate(spaces):
    space["load_writer"] = lambda: writer
    try:
        stories[n] = space["write_stories"]()[0]
    except Exception as error:
        traceback.print_exc()
        stories[n] = {"topic": JOBS[n]["topics"][0], "error": f"Writing failed: {error}"}
    save(stories)
    clock(f"script {n + 1}/{len(spaces)}: {stories[n].get('error') or stories[n].get('title')}")
del writer
for space in spaces:
    space.pop("load_writer", None)
gc.collect()
torch.cuda.empty_cache()

fetching.join()
pipes = spaces[0]["load_painters"]()
clock("painters loaded")
for n, space in enumerate(spaces):
    # paint_all empties the list it is given, so each call gets its own list of the same pipelines.
    space["load_painters"] = lambda: list(pipes)
    if stories[n].get("error"):
        continue
    # Padding puts this story at position n, which is what names its picture files.
    padded = [{"error": "another video"} for _ in range(n)] + [stories[n]]
    try:
        space["paint"](padded)
    except Exception as error:
        traceback.print_exc()
        stories[n]["error"] = f"Painting failed: {error}"
    save(stories)
    clock(f"pictures {n + 1}/{len(spaces)}: {stories[n].get('error') or 'ok'}")
