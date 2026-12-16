# Runs on a Kaggle GPU, started by scripts/toon-shorts.js.
# Writes a script for each topic with an open language model, then paints one
# background per line with SDXL. Output: stories.json and the pictures.
# The runner puts the job in as a quoted JSON string, so user text can never become code.
import base64, gc, json, os, queue, re, subprocess, sys, threading, time, traceback
import urllib.error, urllib.parse, urllib.request

import torch

JOB = json.loads(__JOB__)

# An optional domain template (see assets/js/creative-studio/toon/templates.json). Without one the job is unchanged.
TEMPLATE = JOB.get("template") if isinstance(JOB.get("template"), dict) else None
DATA_TYPES = ["growth", "counter", "line", "donut", "timeline", "equation"]


def template_brief(template):
    """The template's instructions as text for every prompt. Empty without a template."""
    if not template:
        return ""
    arc = " -> ".join(template.get("narrative", {}).get("arc", []))
    rules = "; ".join(template.get("validation", []))
    return (f" Template: {template.get('name', {}).get('en', '')} ({template.get('narrator', '')}). "
            f"{template.get('reasoning', '')} {template.get('writing', '')} "
            f"Story arc, in order: {arc}. {template.get('visualDirection', '')} "
            f"Never break these rules: {rules}. If a claim cannot be supported by the source or a calculation, leave it out.")


# The larger model knows more; the smaller one is used if it cannot be loaded.
WRITER = "Qwen/Qwen2.5-14B-Instruct"
SMALL_WRITER = "Qwen/Qwen2.5-7B-Instruct"
AMBIENCES = ["meadow", "water", "wind", "city", "indoor", "night", "space"]
DIAGRAMS = ["flow", "cycle", "compare"]
PAINTER = "stabilityai/stable-diffusion-xl-base-1.0"
DECODER = "madebyollin/sdxl-vae-fp16-fix"
STEPS = 20
HATS = ["cap", "explorer", "chef", "rain", "none"]
COATS = ["yellow", "blue", "red", "green", "purple", "white"]
ACTIONS = ["idle", "point", "run", "wave", "think", "cheer", "shrug"]
EXPRESSIONS = ["calm", "happy", "curious", "shocked", "determined"]
PEOPLE = ("The characters are ordinary people who explain the topic to each other. They are never the thing "
          "being discussed: they do not speak as it, and never call its actions or products ours.")
SETTING_HINT = ("the place where the topic itself happens, 4 to 12 words, never a living room, classroom, studio "
                "or a view through a window unless the topic is about that place")
ACTING = ("action and expression show how the speaker feels while saying that line, read in context: a greeting "
          "waves, a question is curious and thinks, good news is happy, real excitement cheers, a surprising fact "
          "is shocked, a sad or dangerous fact is calm and never cheerful. Do not repeat one action line after line.")
MASTER = ("You are a careful teacher first and a storyteller second. Work in this order. "
          "1. Find what is true: use only the source text and the checked figures; never add a fact, number, date or "
          "cause they do not give. "
          "2. Reason it through: put the ideas in the order a learner needs them, each one needing only the ones before it "
          "(what it is, how it works, a worked example, what goes wrong, what to do). Work every example step by step, "
          "show each calculation, and check it twice. "
          "3. Only then write the story: people talk, and tell that reasoning. Each line follows from the line before it: "
          "an answer answers the question just asked, a number is the one the reasoning gave, and no line contradicts "
          "an earlier one. If you are not sure a statement is true, leave it out.")
MASTER += template_brief(TEMPLATE)
STYLE = ("flat cartoon illustration, vivid colours, clean bold shapes, soft shading, "
         "storybook background art, wide open empty foreground, highly detailed background, historically accurate")
CLOSE_STYLE = ("flat cartoon illustration, extreme close-up, macro view, one clear subject filling the frame, "
               "vivid colours, bold outlines, highly detailed")
AVOID = ("people, person, human, face, character, crowd, text, letters, words, numbers, "
         "watermark, signature, logo, photograph, blurry, frame, border")
if TEMPLATE:
    # The house cartoon style first, then the genre's world: SDXL reads about 77 tokens and drops what comes last.
    WORLD = (TEMPLATE.get("look") or {}).get("world", "")
    STYLE = f"flat cartoon illustration, vivid colours, storybook background art, wide open empty foreground, {WORLD}"
    SETTING_HINT += f". This video's genre is usually set in places like: {WORLD}"
    AVOID = f"{AVOID}, {TEMPLATE['sdxl']['negative']}"

SYSTEM = f"""You write scripts for narrated vertical cartoon videos of 20 to 45 seconds.
{MASTER}
Reply with one JSON object and nothing else:
{{"title": "...", "setting": "...",
 "cast": [{{"name": "...", "voice": "female" or "male", "hat": one of {HATS}, "coat": one of {COATS}}}],
 "beats": [{{"speaker": "a name from cast", "line": "...", "scene": "...", "action": one of {ACTIONS},
             "expression": one of {EXPRESSIONS}}}]}}
Rules:
- 8 to 10 beats. Each line is one full spoken English sentence of 8 to 14 words.
- The video is a conversation. cast holds 2 characters (3 only if the story needs it), with short
  first names and different coat colours. One is curious and asks; another knows and explains.
  Each line is only the words the speaker says, with no name in front.
- {PEOPLE}
- Every line teaches or advances something specific. Explain the actual how or why.
  Do not write filler such as "mysteries remain" or "we will never know".
- Open with a hook that makes the viewer curious. End with a satisfying final line.
- Take your facts from the source text when one is given, and put them in your own words.
  State only facts you are confident are true. Leave out doubtful numbers and names.
- {ACTING}
- setting is {SETTING_HINT}. For example
  "ancient Egypt, Giza desert plateau" or "inside a space station orbiting Earth".
- scene describes the background picture for that line: a place and its objects, 8 to 25 words.
  It must make sense on its own and stay inside the setting. No people, no characters,
  no writing. Show a thing or place, never an idea. Make each scene different.
- action, expression, hat and coat must be copied exactly from the lists. speaker must be a cast name."""


STARTED = time.time()


def clock(stage):
    """Notes in the log how long the job has taken so far."""
    print(f"[time {(time.time() - STARTED) / 60:.1f} min] {stage}", flush=True)


def tidy(story):
    """Corrects small slips in place, so a good script is not thrown away over one word."""
    if not isinstance(story, dict) or not isinstance(story.get("beats"), list):
        return story
    beats = [b for b in story["beats"] if isinstance(b, dict)]
    cast = [c for c in story.get("cast") or [] if isinstance(c, dict)][:3]
    for i, member in enumerate(cast):
        if member.get("hat") not in HATS:
            member["hat"] = HATS[i]
        # Everyone needs a colour of their own.
        taken = [other["coat"] for other in cast[:i]]
        if member.get("coat") not in COATS or member["coat"] in taken:
            member["coat"] = next(coat for coat in COATS if coat not in taken)
    names = {str(c.get("name", "")).strip().lower(): c.get("name") for c in cast}
    moods = {"surprised": "shocked", "amazed": "shocked", "excited": "happy", "smiling": "happy",
             "thoughtful": "curious", "confused": "curious", "serious": "determined", "confident": "determined",
             "neutral": "calm", "sad": "calm", "worried": "calm"}
    for beat in beats:
        beat["speaker"] = names.get(str(beat.get("speaker", "")).strip().lower(), beat.get("speaker"))
        # A word that is not on the list is dropped, and the player chooses for that line.
        if beat.get("action") not in ACTIONS:
            beat.pop("action", None)
        if beat.get("expression") not in EXPRESSIONS:
            mood = moods.get(str(beat.pop("expression", "")).lower())
            if mood:
                beat["expression"] = mood
    # Too long for the video: drop a question and its answer, keeping the ending.
    words = lambda: sum(len(str(b.get("line", "")).split()) for b in beats)
    while len(beats) > 8 and (words() > 140 or len(beats) > 12):
        del beats[-3:-1]
    story["beats"], story["cast"] = beats, cast
    # Tells the player to use the faces and gestures chosen here.
    story["acting"] = "ai"
    return story


def check(story, strict=True):
    """The reason a script cannot be used, or None. Without strict, only what would break the video."""
    if not isinstance(story, dict) or not isinstance(story.get("beats"), list) or not story["beats"]:
        return "the reply must be a JSON object with a beats list"
    cast = story.get("cast")
    if not isinstance(cast, list) or not 1 <= len(cast) <= 3 or not all(isinstance(c, dict) for c in cast):
        return "cast must list 2 or 3 characters"
    if any(c.get("hat") not in HATS or c.get("coat") not in COATS for c in cast):
        return f"every hat must be one of {HATS} and every coat one of {COATS}"
    names = [str(c.get("name", "")).strip() for c in cast]
    if not all(names) or len(set(names)) != len(names):
        return "every character needs a different name"
    if strict and len(cast) < 2:
        return "cast must have at least 2 characters"
    total = 0
    for i, beat in enumerate(story["beats"], 1):
        if not isinstance(beat, dict):
            return f"beat {i} must be an object"
        line, scene = str(beat.get("line", "")).strip(), str(beat.get("scene", "")).strip()
        words = len(line.split())
        total += words
        if beat.get("speaker") not in names:
            return f"speaker {i} must be one of {names}"
        if not line or not scene:
            return f"beat {i} needs a line and a scene"
        if re.search(r"[^\x20-\x7e\u2018\u2019\u201c\u201d\u2013\u2014]", line):
            return f"line {i} must be plain English"
        if beat.get("action", "idle") not in ACTIONS:
            return f"action {i} must be one of {ACTIONS}"
        if beat.get("expression", "calm") not in EXPRESSIONS:
            return f"expression {i} must be one of {EXPRESSIONS}"
        if strict and not 4 <= words <= 18:
            return f"line {i} must be a full sentence of 8 to 14 words"
        if strict and len(scene.split()) < 6:
            return f"scene {i} is too short; describe the place and its objects"
    # About 60 seconds of speech is the most the video can hold.
    if total > 140 or len(story["beats"]) > 12:
        return "the script is too long; use fewer words"
    if strict and (not 7 <= len(story["beats"]) <= 11 or total < 65):
        return "write 8 to 10 beats of 8 to 14 words each"
    if strict and not 3 <= len(str(story.get("setting", "")).split()) <= 16:
        return "setting must be 4 to 12 words"
    return None


def wikipedia(topic, wanted=()):
    """Text from up to three articles on the topic, and their addresses.
    wanted: article titles to try before the search results."""
    def get(**params):
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({**params, "format": "json"})
        request = urllib.request.Request(url, headers={"User-Agent": "shorts-script-writer/1.0"})
        for pause in (5, 20, 60, None):
            try:
                with urllib.request.urlopen(request, timeout=30) as response:
                    return json.load(response)
            except urllib.error.HTTPError as error:
                # Too many requests: wait and ask again.
                if error.code != 429 or pause is None:
                    raise
                time.sleep(pause)

    parts, sources, seen = [], [], set()
    try:
        found = get(action="query", list="search", srsearch=topic, srlimit=4)["query"]["search"]
        for title in [*wanted, *(item["title"] for item in found)]:
            if len(parts) == 3:
                break
            if not isinstance(title, str) or re.search(r"\((film|album|song|band|disambiguation|.*TV.*)\)|\bfilm\b", title):
                continue
            page = next(iter(get(action="query", prop="extracts", explaintext=1, redirects=1,
                                 titles=title)["query"]["pages"].values()))
            name, text = page.get("title", title), page.get("extract", "")
            if len(text) < 600 or name in seen:
                continue
            seen.add(name)
            parts.append(f"{name}:\n{text[:3000]}")
            sources.append("https://en.wikipedia.org/wiki/" + urllib.parse.quote(name.replace(" ", "_")))
            time.sleep(1)
    except Exception as error:
        print(f"source text for '{topic}' is incomplete: {error}", flush=True)
    return "\n\n".join(parts), sources


def article_titles(tokenizer, model, topic, seed):
    """The writer names the articles it wants; searching on a topic alone often misses them."""
    chat = [{"role": "user", "content": "Name the two English Wikipedia articles that best explain this topic: "
             f'{topic}\nReply with JSON only: {{"titles": ["...", "..."]}}'}]
    try:
        return parse(reply_to(tokenizer, model, chat, seed, 0))["titles"][:2]
    except (ValueError, KeyError, TypeError):
        return []


def attached(part):
    """The folder of a model Kaggle has attached to this job, or None."""
    for root, _, files in os.walk("/kaggle/input"):
        if part in root.lower() and "config.json" in files and "tokenizer_config.json" in files:
            return root
    return None


def fetch_painter():
    """Downloads the image model in the background, so it is ready when the script is."""
    def work():
        try:
            from huggingface_hub import snapshot_download
            snapshot_download(PAINTER, allow_patterns=["*.json", "*.txt", "*.fp16.safetensors"])
            snapshot_download(DECODER)
        except Exception:
            traceback.print_exc()
    thread = threading.Thread(target=work, daemon=True)
    thread.start()
    return thread


def load_writer():
    from transformers import AutoModelForCausalLM, AutoTokenizer
    source = attached("14b-instruct") or WRITER
    try:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "bitsandbytes"], check=True)
        from transformers import BitsAndBytesConfig
        four_bit = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                                      bnb_4bit_compute_dtype=torch.float16)
        model = AutoModelForCausalLM.from_pretrained(source, quantization_config=four_bit, device_map="auto")
        return AutoTokenizer.from_pretrained(source), model, WRITER
    except Exception:
        traceback.print_exc()
        model = AutoModelForCausalLM.from_pretrained(SMALL_WRITER, torch_dtype=torch.float16, device_map="auto")
        return AutoTokenizer.from_pretrained(SMALL_WRITER), model, SMALL_WRITER


def reply_to(tokenizer, model, chat, seed, temperature):
    torch.manual_seed(seed)
    inputs = tokenizer.apply_chat_template(chat, add_generation_prompt=True, return_tensors="pt",
                                           return_dict=True).to(model.device)
    sampling = dict(do_sample=True, temperature=temperature, top_p=0.9) if temperature else dict(do_sample=False)
    out = model.generate(**inputs, max_new_tokens=1600, **sampling)
    return tokenizer.decode(out[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)


def parse(reply):
    return json.loads(reply[reply.index("{"):reply.rindex("}") + 1])


def doubts(tokenizer, model, story, source, seed):
    """Lines the model judges false when it reads them back against the source."""
    return [f"line {item['line']}: {item['why']}" for item in review_script(tokenizer, model, story, source, seed)]


def review_script(tokenizer, model, story, source, seed, only=None):
    """The lines judged false, with corrections. only: the line numbers to look at."""
    lines = "\n".join(f"{i}. {beat['line']}" for i, beat in enumerate(story["beats"], 1) if not only or i in only)
    chat = [
        {"role": "system", "content": "You are a strict fact checker. Reply with JSON only: "
         '{"wrong": [{"line": number, "why": "short reason", "fixed": "the corrected spoken line"}]}. '
         "wrong lists only spoken lines that are false or contradict the source or established science; "
         "questions and opinions are not wrong."},
        {"role": "user", "content": f"Source:\n{source or '(none)'}\n\nScript:\n{lines}"}]
    try:
        reply = parse(reply_to(tokenizer, model, chat, seed, 0))
    except ValueError:
        return []
    same = lambda a, b: re.sub(r"\W", "", str(a)).lower() == re.sub(r"\W", "", str(b)).lower()
    # A "correction" identical to the line is not a real objection.
    return [item for item in reply.get("wrong") or []
            if isinstance(item, dict) and isinstance(item.get("line"), int)
            and 1 <= item["line"] <= len(story["beats"]) and (not only or item["line"] in only)
            and not same(item.get("fixed", ""), story["beats"][item["line"] - 1]["line"])]


def correct(tokenizer, model, story, source, seed):
    """Fixes what the checker objects to; a line it still disputes, or that only repeats another, is left out."""
    changes, rewritten, disputed = [], set(), {}
    for item in review_script(tokenizer, model, story, source, seed):
        beat = story["beats"][item["line"] - 1]
        fixed = str(item.get("fixed", "")).strip()
        if odd_figures(fixed) and not odd_figures(beat["line"]):
            # The checker's arithmetic is not trusted over the calculated figures.
            continue
        if 5 <= len(fixed.split()) <= 20 and fixed.isascii():
            changes.append(f'"{beat["line"]}" became "{fixed}" ({item.get("why")})')
            beat["line"] = fixed
            rewritten.add(item["line"])
        else:
            disputed[item["line"]] = item.get("why")
    if rewritten:
        for item in review_script(tokenizer, model, story, source, seed + 1, only=rewritten):
            disputed[item["line"]] = item.get("why")
    warnings = []
    for number, why in sorted(disputed.items(), reverse=True):
        if len(story["beats"]) > 8:
            changes.append(f'removed "{story["beats"].pop(number - 1)["line"]}" ({why})')
        else:
            warnings.append(f"line {number}: {why}")
    # A correction can turn two lines into the same point.
    kept = []
    for position, beat in enumerate(story["beats"]):
        left = len(story["beats"]) - position - 1
        if repeats(beat["line"], [other["line"] for other in kept]) and len(kept) + left >= 8:
            changes.append(f'removed "{beat["line"]}" (said already)')
        else:
            kept.append(beat)
    story["beats"] = kept
    story["corrections"] = changes
    return warnings


# The characters are people explaining the topic, so they get people's names.
NAMES = {"female": ["Mia", "Ana", "Zoe"], "male": ["Ben", "Leo", "Sam"]}
INDOORS = re.compile(r"\b(living room|lounge|bedroom|classroom|studio|office|window)\b", re.I)


def out_of_place(setting, topic):
    """True when the setting is a room that has nothing to do with the topic."""
    found = INDOORS.search(str(setting))
    return bool(found) and found.group(1).lower() not in topic.lower()


def rename(cast):
    used = {"female": 0, "male": 0}
    for i, member in enumerate(cast):
        voice = member.get("voice") if member.get("voice") in NAMES else ("male" if i == 1 else "female")
        member["voice"], member["name"] = voice, NAMES[voice][used[voice] % 3]
        used[voice] += 1


NUMBER = re.compile(r"(\d+(?:,\d{3})*(?:\.\d+)?)(\s*(?:%|percent|per cent))?", re.I)


UNITS = dict(zip("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen "
                 "fifteen sixteen seventeen eighteen nineteen".split(), range(20)))
TENS = dict(zip("twenty thirty forty fifty sixty seventy eighty ninety".split(), range(20, 100, 10)))
SCALES = {"thousand": 10 ** 3, "million": 10 ** 6, "billion": 10 ** 9}
WORD = "|".join(sorted([*UNITS, *TENS, *SCALES, "hundred"], key=len, reverse=True))
# A spelled number starts with a unit or a ten: "a hundred" and "thousands" are ways of speaking.
SPELLED = re.compile(rf"\b((?:{'|'.join(sorted([*UNITS, *TENS], key=len, reverse=True))})\b"
                     rf"(?:(?:[\s-]+|\s+and\s+)(?:{WORD})\b)*)(\s*(?:%|percent|per cent))?", re.I)


def spelled_value(words):
    total = part = 0
    for word in re.split(r"[\s-]+", words.lower()):
        if word == "hundred":
            part *= 100
        elif word in SCALES:
            total, part = total + part * SCALES[word], 0
        else:
            part += UNITS.get(word, TENS.get(word, 0))
    return float(total + part)


def numbers(text):
    """(value, is a percentage) for every number written in digits, and for spelled numbers
    from ten up or said as a percentage."""
    found = {(float(m[1].replace(",", "")), bool(m[2])) for m in NUMBER.finditer(str(text))}
    for m in SPELLED.finditer(str(text)):
        value = spelled_value(m[1])
        if value >= 10 or m[2]:
            found.add((value, bool(m[2])))
    return found


def figures_given():
    """The figures box and the chart, as one list of facts."""
    lines = [JOB["facts"]] if JOB.get("facts") else []
    chart = JOB.get("chart")
    if chart:
        names = chart.get("names") or ["with compounding", "without compounding"]
        lines.append(f"{chart['title']}:")
        for item in chart["items"]:
            other = f"; {names[1]} {item['plain']:,}" if "plain" in item else ""
            first = f"{names[0]} " if "plain" in item else ""
            lines.append(f"{item['label']}: {first}{item['value']:,}{other}")
    return "\n".join(lines)


def odd_figures(line):
    """Numbers in a line that the author did not give. With the author's own text, any
    percentage, decimal or number from 10 up must be one of theirs (rounding is allowed).
    With only a figures box, large numbers must be. Spelled numbers below ten are not checked unless they are percentages."""
    given = "\n".join([figures_given(), str(JOB.get("text") or "")]).strip()
    if not given:
        return []
    allowed = numbers(given)
    plain = {value for value, _ in allowed}
    percents = {value for value, percent in allowed if percent}
    rounded = {float(int(v)) for v in plain} | {float(int(v + 0.5)) for v in plain}
    least = 10 if JOB.get("text") else 100
    odd = []
    for value, percent in numbers(line):
        if percent and JOB.get("text"):
            if value not in percents:
                odd.append(value)
        elif value not in plain and value not in rounded and (value >= least or (JOB.get("text") and value % 1)):
            odd.append(value)
    return sorted(int(v) if v % 1 == 0 else v for v in odd)


def figure_warnings(story):
    """What is left for the author to check after the writing and correcting."""
    return [f"line {i} has a number you did not give: {', '.join(map(str, odd))}"
            for i, beat in enumerate(story["beats"], 1) if (odd := odd_figures(beat.get("line", "")))]


# ---- Template checks: deterministic code, run after the model's own checking. ----
# These are not independent fact checking: they catch arithmetic slips, repeats, rule breaks and
# numbers nobody gave. Facts that cannot be tied to the source stay marked as unverified.
OPERATIONS = {"+": lambda a, b: a + b, "-": lambda a, b: a - b, "x": lambda a, b: a * b, "*": lambda a, b: a * b,
              "\u00d7": lambda a, b: a * b, "/": lambda a, b: a / b if b else float("nan"), "\u00f7": lambda a, b: a / b if b else float("nan")}
SUM = re.compile(r"(?<![\d.,])(\d+(?:,\d{3})*(?:\.\d+)?)\s*([-+x*/\u00d7\u00f7])\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*=\s*(\d+(?:,\d{3})*(?:\.\d+)?)")
PERCENT_OF = re.compile(r"(\d+(?:\.\d+)?)\s*(?:%|percent)\s+of\s+(\d+(?:,\d{3})*(?:\.\d+)?)\s+(?:is|equals|=)\s+(\d+(?:,\d{3})*(?:\.\d+)?)", re.I)


def close(a, b):
    return abs(a - b) <= max(0.01, abs(b) * 0.005)


def arithmetic_slips(line):
    """Written sums ("12 x 4 = 50") and "N% of M is K" that are wrong."""
    value = lambda text: float(text.replace(",", ""))
    slips = []
    for a, op, b, c in SUM.findall(line):
        if not close(OPERATIONS[op](value(a), value(b)), value(c)):
            slips.append(f"{a} {op} {b} is not {c}")
    for percent, whole, part in PERCENT_OF.findall(line):
        if not close(value(percent) / 100 * value(whole), value(part)):
            slips.append(f"{percent}% of {whole} is not {part}")
    return slips


def compound_series(principal, rate, years, every=1):
    """Balance after each period, in cents, computed here and never taken from the model."""
    return [(year, round(principal * (1 + rate / 100) ** year, 2)) for year in range(0, years + 1, every)]


def derived_figures(text):
    """Figures a reader can calculate from the given ones: a compounded balance for a given rate."""
    given = sorted({v for v, _ in numbers(text)})
    percents = sorted({v for v, p in numbers(text) if p})
    out = set()
    for rate in percents:
        for principal in given:
            if principal > 1 and principal != rate:
                out.update(value for _, value in compound_series(principal, rate, 40))
    return out


def similar(a, b):
    """True when two lines say much the same thing in different words."""
    x, y = content(a), content(b)
    # Two lines that give different figures make different points, however alike their wording.
    first, second = {v for v, _ in numbers(a)}, {v for v, _ in numbers(b)}
    if (first or second) and first != second:
        return False
    return bool(x and y) and len(x & y) / min(len(x), len(y)) >= 0.75 and len(x & y) >= 3


RULES = {
    "no-guaranteed-returns": (r"\b(guaranteed?|risk[- ]free|cannot lose|will (?:double|triple)|always (?:rises?|grows?))\b", "promises a financial outcome"),
    "no-guaranteed-outcomes": (r"\b(guaranteed?|will (?:definitely|certainly) (?:build|lose|gain))\b", "promises a physical outcome"),
    "no-dose-or-treatment-advice": (r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|ml|iu|units)\b|\byou should take\b|\bstop taking\b", "gives a dose or treatment advice"),
    "no-personal-diagnosis": (r"\byou (?:have|probably have|are suffering)\b|\byour symptoms\b", "speaks as if diagnosing the viewer"),
    "no-personal-diet-prescription": (r"\byou should (?:eat|cut|avoid|follow)\b|\bthis diet will\b", "prescribes a personal diet"),
    "no-personal-prescription": (r"\byou should (?:lift|train|do \d+)\b|\bthis (?:plan|routine) will\b", "prescribes personal exercise"),
    "no-exaggerated-health-claims": (r"\b(cures?|miracle|detox(?:es|ify)?|superfood|melts? fat|boosts? immunity)\b", "makes an exaggerated health claim"),
    "no-fabricated-quotes": (r"[\"\u201c][^\"\u201d]{12,}[\"\u201d]\s*(?:,\s*)?(?:he|she|they|\w+)\s+(?:said|wrote|declared|whispered)", "quotes words nobody can source"),
    "no-fabricated-testimonials-or-stats": (r"\b(customers (?:say|love)|five[- ]star|\d+\s*(?:%|percent) of (?:users|customers)|rated)\b", "uses a testimonial or user statistic"),
    "no-electrical-gas-structural-repair": (r"\b(rewire|open the (?:gas|panel)|cut the (?:wire|pipe)|remove the (?:wall|beam)|bypass the (?:fuse|breaker))\b", "gives a hazardous repair step"),
    "no-chemical-instructions": (r"\b(?:spray|apply|mix)\b.{0,40}\b(?:pesticide|herbicide|fertili[sz]er)\b", "gives agricultural chemical instructions"),
    "no-unsafe-technique": (r"\b(?:lock out your (?:knees|elbows)|ignore the pain|push through the pain)\b", "gives unsafe technique advice"),
    "no-invented-laws-or-deadlines": (r"\b(?:section|article|act)\s+\d+|\bwithin \d+ (?:days|months) of\b", "names a specific law or deadline"),
    "not-legal-advice": (r"\byou (?:must|should) (?:sue|file|sign|plead)\b", "reads as legal advice"),
}
# A critical break in these domains is reported as blocking, never as a quiet warning.
SERIOUS = {"medical", "financial", "legal", "safety", "engineering"}


STAGE_WORDS = re.compile(r"\b(after|before|then|first|second|third|next|later|period|stage|step|round)\b|\b(?:in|at|by|during) (?:year|month|week|day)\b|\b(?:year|month|week|day) (?:\d+|one|two|three|four|five)\b|\b\d+ (?:years|months|weeks|days)\b", re.I)
QUANTITY = re.compile(r"\b((?:[a-z]+ ){0,2}(?:rate|price|cost|salary|speed|temperature|dose|distance|score|limit|total|fee|tax))\s+(?:is|was|of|at|equals|=)\s+(?:about |around )?\$?(\d+(?:,\d{3})*(?:\.\d+)?)", re.I)
YEARS_LATER = re.compile(r"\b(\d{4})\b[^.]{0,90}?\b(?:later|then|afterwards?|after that|next)\b[^.]{0,90}?\b(\d{4})\b", re.I)
YEARS_BEFORE = re.compile(r"\b(\d{4})\b[^.]{0,90}?\bbefore\b[^.]{0,90}?\b(\d{4})\b", re.I)
SHARE_CUE = re.compile(r"\b(split|share|shares|divides|breakdown|makes? up|made up|accounts? for|of the total|in total)\b", re.I)


def extra_checks(beats, text_all, finance):
    """More deterministic checks. Each returns (line, message, is_critical). Heuristics with known limits:
    they look at wording and numbers, not at meaning, so what they cannot read is neither passed nor failed."""
    out, quantities = [], {}
    for i, beat in enumerate(beats, 1):
        line = beat.get("line", "")
        for m in QUANTITY.finditer(line):
            name = re.sub(r"^(?:the|a|an|its|their) ", "", m.group(1).lower().strip())
            if STAGE_WORDS.search(line) or not name:
                continue
            value = float(m.group(2).replace(",", ""))
            if name in quantities and not close(quantities[name][1], value):
                out.append((i, f"contradicts line {quantities[name][0]}: {name} is {quantities[name][1]:g} there and {value:g} here", True))
            quantities.setdefault(name, (i, value))
        for pattern, wrong in ((YEARS_LATER, lambda a, b: b < a), (YEARS_BEFORE, lambda a, b: a > b)):
            m = pattern.search(line)
            if m and wrong(int(m.group(1)), int(m.group(2))) and all(1000 <= int(v) <= 2100 for v in m.groups()):
                out.append((i, f"the order of the years {m.group(1)} and {m.group(2)} does not match the words between them", True))
        shares = [float(v) for v in re.findall(r"(\d+(?:\.\d+)?)\s*(?:%|percent)", line)]
        if len(shares) >= 3 and SHARE_CUE.search(line) and not close(sum(shares), 100) and sum(shares) > 100.5:
            out.append((i, f"the shares add up to {sum(shares):g} percent, more than the whole", True))
        if len(shares) >= 3 and SHARE_CUE.search(line) and 99.5 > sum(shares) and re.search(r"\b(all|whole|entire|everything)\b", line, re.I):
            out.append((i, f"the shares add up to {sum(shares):g} percent, not the whole", False))
        if re.search(r"\b(?:interest |growth |tax )?rate\b[^.]{0,25}\$\s?\d", line, re.I) or re.search(r"\$\s?\d[\d,.]*\s*(?:%|percent)", line):
            out.append((i, "a rate is written as an amount of money, or an amount as a percentage", True))
        nums = {v for v, _ in numbers(line)}
        if len(nums) >= 2:
            for j in range(i - 1):
                if nums == {v for v, _ in numbers(beats[j].get("line", ""))} and not STAGE_WORDS.search(line):
                    out.append((i, f"repeats the figures of line {j + 1}", False))
                    break
    if finance and re.search(r"\d\s*(?:%|percent)", text_all) and re.search(r"\binterest\b|\breturn\b", text_all, re.I):
        if not re.search(r"\b(annual|annually|monthly|per year|a year|each year|every year|compounded|simple interest|per month)\b", text_all, re.I):
            out.append((0, "an assumption is missing: how often the interest is added", False))
        if not re.search(r"\b(hypothetical|example|assum\w*|suppose|imagine|illustrat\w*)\b", text_all, re.I):
            out.append((0, "the figures are not labelled as a hypothetical example", False))
    return out


def validate_story(story, source):
    """Deterministic checks and the record of what was checked. Adds story["validation"] and story["sceneMap"]."""
    started = time.time()
    beats = story.get("beats", [])
    found, blocking = [], []
    given = "\n".join([source or "", figures_given(), str(JOB.get("text") or "")])
    pool = numbers(given)
    allowed = {value for value, _ in pool}
    for i, beat in enumerate(beats, 1):
        line = beat.get("line", "")
        for slip in arithmetic_slips(line):
            found.append(f"line {i}: wrong arithmetic: {slip}")
            blocking.append(f"line {i}: wrong arithmetic: {slip}")
        for earlier in range(i - 1):
            if similar(line, beats[earlier].get("line", "")):
                found.append(f"line {i}: says much the same as line {earlier + 1}")
                break
    if TEMPLATE:
        critical = TEMPLATE.get("criticalDomain") in SERIOUS
        for number, message, serious in extra_checks(beats, " ".join(b.get("line", "") for b in beats), TEMPLATE.get("criticalDomain") == "financial"):
            note = f"line {number}: {message}" if number else message
            found.append(note)
            if serious and critical and number:
                blocking.append(note)
        for rule in TEMPLATE.get("validation", []):
            if rule not in RULES:
                continue
            pattern, why = RULES[rule]
            for i, beat in enumerate(beats, 1):
                if re.search(pattern, beat.get("line", ""), re.I):
                    note = f"line {i}: {why} ({rule})"
                    found.append(note)
                    if critical:
                        blocking.append(note)
        if "jurisdiction-and-date-required" in TEMPLATE.get("validation", []) and not re.search(
                r"\b(in|under) (the )?[A-Z][a-z]+|\b(19|20)\d\d\b", " ".join(b.get("line", "") for b in beats)):
            found.append("no jurisdiction or date is named: the video must be read as general legal education")
        if "figures-from-code" in TEMPLATE.get("validation", []):
            invented = [f"line {i}: {n} is not in the source or a calculation" for i, b in enumerate(beats, 1)
                        for n in odd_figures(b.get("line", "")) if n not in allowed and n not in {round(v) for v in derived_figures(given)}]
            found += invented
    story["validation"] = {
        "template": (TEMPLATE or {}).get("id"), "version": (TEMPLATE or {}).get("version"),
        "checks": ["arithmetic", "repeats", *(TEMPLATE or {}).get("validation", [])],
        "warnings": found, "blocking": blocking, "verified": not blocking,
        "ledger": {"claims": [{"line": i, "kind": claim_kind(b.get("line", ""), source)} for i, b in enumerate(beats, 1)],
                   "givenFigures": sorted(allowed)[:40], "years": sorted({y for b in beats for y in re.findall(r"\b(?:1[0-9]|20)\d\d\b", b.get("line", ""))}),
                   "characters": [m.get("name") for m in JOB.get("cast") or []] or sorted({b.get("speaker") for b in beats if b.get("speaker")}),
                   "note": "A second pass by the same model is not independent fact checking; claims without a source are listed, not proven."},
        "seconds": round(time.time() - started, 3)}
    story["sceneMap"] = [{"line": i, "narration": b.get("line", ""), "primitive": (b.get("diagram") or {}).get("type") or b.get("kind") or "character",
                          "hasPicture": bool(b.get("scene")), "concept": (b.get("diagram") or {}).get("title") or b.get("scene", "")[:60]}
                         for i, b in enumerate(beats, 1)]
    return found


def who_is_who():
    return "; ".join(f"{member['name']} is {member['role']}" for member in JOB.get("cast") or [])


def apply_chart(story, chart):
    """Puts the calculated chart on up to two lines that talk about the years or the figures."""
    beats = story["beats"]
    free_line = lambda i: 0 < i < len(beats) - 1 and not beats[i].get("kind") and not beats[i].get("prop")
    figures = [f"{int(item['value']):,}" for item in chart["items"]]
    wanted = [i for i, beat in enumerate(beats) if free_line(i) and any(f in beat["line"] for f in figures)]
    wanted += [i for i, beat in enumerate(beats) if free_line(i) and "years" in beat["line"].lower()]
    wanted += [i for i in range(len(beats) // 2, len(beats)) if free_line(i)]
    chosen = []
    for i in wanted:
        if len(chosen) < 2 and all(abs(i - other) >= 8 for other in chosen):
            chosen.append(i)
    for i in chosen:
        beats[i]["kind"] = "diagram"
        beats[i]["diagram"] = {"type": "growth", "title": chart["title"], "items": [dict(item) for item in chart["items"]]}
        if chart.get("names"):
            beats[i]["diagram"]["names"] = list(chart["names"])


def brief_text(logic):
    """The reasoning as plain text a later prompt can quote."""
    if not logic:
        return ""
    lines = [f"What the video teaches: {logic['summary']}"]
    lines += [f"Point {i}: {p['claim']} (because {p['because']})" for i, p in enumerate(logic["points"], 1)]
    example = logic["example"]
    lines.append(f"Worked example: {example['setup']}")
    lines += [f"  Step {i}: {step}" for i, step in enumerate(example["steps"], 1)]
    lines.append(f"  Result: {example['result']}")
    lines += [f"Common mistake: {m}" for m in logic.get("mistakes", [])]
    if logic.get("conclusion"):
        lines.append(f"Conclusion: {logic['conclusion']}")
    return "\n".join(lines)


def logic_ok(logic):
    try:
        return (isinstance(logic["summary"], str) and len(logic["points"]) >= 4
                and all(isinstance(p["claim"], str) and isinstance(p["because"], str) for p in logic["points"])
                and len(logic["example"]["steps"]) >= 2 and all(isinstance(s, str) for s in logic["example"]["steps"])
                and isinstance(logic["example"]["setup"], str) and isinstance(logic["example"]["result"], str)
                and isinstance(logic.get("conclusion", ""), str) and isinstance(logic.get("mistakes", []), list))
    except (KeyError, TypeError):
        return False


def reason(tokenizer, model, topic, source, seed):
    """Works out what is true and in what order to tell it, then checks the steps, before any story is written."""
    given = figures_given()
    facts = f"Checked figures, use exactly these and no other large numbers:\n{given}\n\n" if given else ""
    chat = [{"role": "system", "content": MASTER}, {"role": "user", "content": f"""Topic: {topic}

{facts}Source text:
{source[:6800]}

Do steps 1 and 2 only: no story yet. Reply with JSON only:
{{"summary": "what this video teaches, one sentence",
 "points": [{{"claim": "one true statement", "because": "why it is true, one short sentence"}}],
 "example": {{"setup": "one concrete case with named people or objects and their amounts",
              "steps": ["one step per item, with its calculation shown"], "result": "what the steps prove"}},
 "mistakes": ["a common wrong belief, and why it is wrong"],
 "conclusion": "what the learner now understands or can do"}}
- points: 6 to 9, in teaching order, each needing only the earlier ones.
- example: 3 to 6 steps. If the topic compares two choices, work through BOTH with the same amounts, then say which is better and why.
- mistakes: 2 or 3."""}]
    logic = None
    for attempt in range(3):
        try:
            candidate = parse(reply_to(tokenizer, model, chat, seed + attempt, 0.4))
            if logic_ok(candidate):
                logic = candidate
                break
            print(f"reasoning attempt {attempt}: reply refused, keys {sorted(candidate) if isinstance(candidate, dict) else type(candidate).__name__}", flush=True)
        except (ValueError, KeyError, TypeError) as error:
            print(f"reasoning attempt {attempt}: {type(error).__name__}: {error}", flush=True)
    if logic is None:
        return None
    # A second reading: does every step follow, is every sum right, is every claim in the source?
    check = [{"role": "system", "content": "You are a strict checker of logic and arithmetic. Reply with JSON only."},
             {"role": "user", "content": f"""Source text:
{source[:6800]}

{facts}Reasoning to check:
{json.dumps(logic)}

Find every step that does not follow from the one before, every calculation that is wrong (redo each sum yourself),
every claim the source or the checked figures do not support, and every place where the reasoning contradicts itself.
Reply with the same JSON structure, with each problem fixed or removed. Keep what was right."""}]
    try:
        fixed = parse(reply_to(tokenizer, model, check, seed + 9, 0.2))
        if logic_ok(fixed):
            logic = fixed
    except (ValueError, KeyError, TypeError):
        pass
    return logic


def plan_long(tokenizer, model, topic, source, seed, logic=None):
    """Title, setting, three characters and the chapters of a long video."""
    people = f"these three people ({who_is_who()})" if JOB.get("cast") else "three friends"
    chat = [{"role": "system", "content": MASTER}, {"role": "user", "content": f"""Plan a long cartoon video where {people} talk about: {topic}
{"The logic to tell, in this order:" + chr(10) + brief_text(logic) + chr(10) + "The chapters follow that logic in order: each tells one or two of its points, the worked example gets its own chapters, then the mistakes, then the conclusion." + chr(10) if logic else ""}Reply with JSON only:
{{"title": "...", "setting": "{SETTING_HINT}",
 "cast": [{{"name": "short first name", "voice": "female" or "male" to suit the name, "hat": one of {HATS}, "coat": one of {COATS}}}, two more],
 "chapters": ["10 chapter titles. Each is a different job and names its own content, for example: a question that opens the talk; what the thing is; a worked example with named people or objects and their amounts; how it works step by step; a common mistake; a surprising fact; a comparison of two choices; what each person will do now. Never two chapters on the same point. If the topic compares two choices or people, one chapter works through BOTH with the same amounts, and the next says who ended up better and why."]}}

Source text:
{source[:6800]}"""}]
    for attempt in range(4):
        try:
            plan = parse(reply_to(tokenizer, model, chat, seed + attempt, 0.7))
            if len(plan["cast"]) >= 3 and len(plan["chapters"]) >= 6 and plan["title"] and plan["setting"]:
                if out_of_place(plan["setting"], topic):
                    if attempt < 3:
                        continue
                    plan["setting"] = f"outdoors where {topic} happens"
                if JOB.get("cast"):
                    plan["cast"] = [dict(member) for member in JOB["cast"]]
                else:
                    rename(plan["cast"][:3])
                return plan
        except (ValueError, KeyError, TypeError):
            pass
    return None


COMMON = set("that this with they them their then than from into your what when which have does will also very more "
             "most some just like about because there these those each every other make makes made".split())


def content(line):
    return {word.rstrip("s") for word in re.findall(r"[a-z]+", line.lower()) if len(word) > 3 and word not in COMMON}


FILLER = set("the a an and of to in is it be your you we our for on at as".split())


def grams(line):
    """Runs of three words, ignoring small ones: a phrase said twice shows up here."""
    words = [w for w in re.findall(r"[a-z']+", line.lower()) if w not in FILLER]
    return {tuple(words[i:i + 3]) for i in range(len(words) - 2)}


def comparisons(said):
    """The things earlier lines were compared to ("like a snowball"), so they are not used again."""
    return sorted({m for line in said for m in re.findall(r"\blike (?:a |an |the |your |planting |adding )?([a-z]+)", line.lower())})


def compares(line):
    """True when a line explains by comparison ("like a snowball", "as if", "imagine")."""
    return bool(re.search(r"\blike (?:a|an|the|your|my|when|planting|adding|remembering)\b|\bimagine\b|\bjust as\b|\bas if\b", line.lower()))


def repeats(line, earlier):
    """True when a line makes much the same point, or says much the same words, as one already said."""
    words = content(line)
    for other in earlier:
        shared = words & content(other)
        if grams(line) & grams(other):
            return True
        if line.strip().lower() == other.strip().lower() or (
                len(shared) >= 3 and len(shared) >= 0.7 * min(len(words), len(content(other)))):
            return True
    return False


def chapter_problem(beats, names, said):
    if not 6 <= len(beats) <= 10:
        return "write exactly 8 beats"
    repeated = sum(repeats(str(b.get("line", "")), said) for b in beats)
    if repeated > len(beats) // 2:
        return "most lines repeat points already made; say new things"
    for i, beat in enumerate(beats, 1):
        line = str(beat.get("line", "")).strip()
        if beat.get("speaker") not in names:
            return f"speaker {i} must be one of {names}"
        if not 7 <= len(line.split()) <= 20:
            return f"line {i} must be a sentence of 8 to 14 words"
        if re.search(r"[^\x20-\x7e\u2018\u2019\u201c\u201d\u2013\u2014]", line):
            return f"line {i} must be plain English"
        if len(str(beat.get("scene", "")).split()) < 4:
            return f"beat {i} needs a scene of 8 to 25 words"
    return None


def write_long(tokenizer, model, topic, source, seed, logic=None):
    """Writes chapter by chapter until the talking fills the wanted time."""
    plan = plan_long(tokenizer, model, topic, source, seed, logic)
    if plan is None:
        return None
    story = tidy({**plan, "beats": []})
    names = [c.get("name") for c in story["cast"]]
    places = JOB.get("places") or []
    # About 2.7 spoken words fill a second, pauses included.
    wanted = JOB["seconds"] * 2.7
    words, said, beats = 0, [], []
    # A narrow topic can run out of points before the time is full. The talk then goes on with new angles.
    more = ["a simple everyday example with named people", "a question one of them asks and the answer",
            "a common mistake and how to avoid it", "a surprising fact", "a short story from their own lives",
            "two choices compared", "what each of them will do next", "a last piece of advice"]
    for number, chapter in enumerate(list(plan["chapters"]) + more):
        if words >= wanted - 40:
            break
        last = words + 90 >= wanted
        # The conversation moves through the given places as it goes.
        place = places[min(len(places) - 1, int(words / wanted * len(places)))] if places else None
        scene_note = f"This part of the talk happens in {place['name']}.\n" if place else ""
        who_note = (f"Who is who: {who_is_who()}. Each speaks from their own role and life, never alike: the one who knows "
                    "explains and gives examples, the one who is learning asks and says what is unclear, the third "
                    "tells what it means in daily life. Each of the three speaks at least twice.\n") if JOB.get("cast") else ""
        used = comparisons(said)
        compare_note = (f"Comparisons already used, do not use them again: {', '.join(used)}.\n" if used else "")
        logic_note = (f"The logic to tell. Every claim and number you say must match it; add no fact it lacks:\n{brief_text(logic)}\n"
                      if logic else "")
        chat = [{"role": "system", "content": MASTER}, {"role": "user", "content": f"""A cartoon video about {topic}. Characters: {names}.
Chapters: {plan["chapters"]}
{logic_note}
Said so far:
{chr(10).join(said[-24:]) or "(nothing yet)"}

Write chapter {number + 1}, "{chapter}", as a lively conversation. All three characters speak.
{PEOPLE}
{who_note}{scene_note}{compare_note}Reply with JSON only: {{"beats": [{{"speaker": "...", "line": "...", "scene": "...", "action": one of {ACTIONS},
"expression": one of {EXPRESSIONS}}}]}}
- Exactly 8 beats. Each line is one spoken sentence of 9 to 14 words, with no name in front.
- Each line follows from the line before it: an answer answers the question just asked, and a number is exactly the one in the logic.
- This chapter's job is "{chapter}". At least 5 of the 8 lines are specific to it: a named person or object, an amount, or a step, from the source. No empty slogans such as "every day counts" or "it grows over time". At most one line in the whole chapter compares the thing to something else ("like a..."); explain with the real example instead.
- Say only new things, taken from the source or from a simple everyday example. Never return to a point already made. Do not greet again.
- Do not state an amount, percentage or year unless it appears in the source text.
- {"This is the final chapter: end warmly." if last else "Do not say goodbye."}
- {ACTING}
- scene: the picture for this line, 8 to 20 words. Show exactly the thing the line is about, in close-up
  when it is small, and make it look different from the picture before. Name only what is seen: never the
  characters, and no background detail repeated from line to line. No writing.

Source text:
{source}"""}]
        best = None
        for attempt in range(4):
            reply = reply_to(tokenizer, model, chat, seed + number * 10 + attempt, 0.7)
            try:
                part = tidy({"cast": story["cast"], "beats": parse(reply)["beats"][:10]})["beats"]
                if place:
                    for beat in part:
                        beat["scene"] = place["picture"]
                problem = chapter_problem(part, names, [line.split(": ", 1)[1] for line in said])
                wrong_figures = [n for b in part for n in odd_figures(b.get("line", ""))]
                if wrong_figures:
                    problem = f"use only the figures in the source; remove {wrong_figures}"
                usable = [b for b in part if b.get("speaker") in names and str(b.get("line", "")).strip()
                          and str(b.get("scene", "")).strip()]
                if len(usable) >= 4:
                    best = part if not problem else best or usable
            except (ValueError, KeyError, TypeError):
                problem = "the reply was not valid JSON"
            if not problem:
                break
            print(f"chapter {number + 1} attempt {attempt}: {problem}", flush=True)
            chat = chat[:1] + [{"role": "assistant", "content": reply},
                               {"role": "user", "content": f"Rejected: {problem}. Send the corrected JSON."}]
        dropped = 0
        for beat in best or []:
            earlier = [line.split(": ", 1)[1] for line in said]
            # One comparison in fourteen lines is plenty; more turns the talk into a string of pictures.
            too_many = compares(beat["line"]) and sum(map(compares, earlier)) >= len(earlier) // 14 + 1
            if odd_figures(beat["line"]) or repeats(beat["line"], earlier) or too_many:
                dropped += 1
                continue
            beats.append(beat)
            said.append(f"{beat['speaker']}: {beat['line'].strip()}")
            words += len(beat["line"].split())
        print(f"chapter {number + 1} done, {words} words, {dropped} lines dropped", flush=True)
    if words < wanted * 0.7:
        return None
    if places:
        # One picture per place keeps each room the same from line to line.
        story = {**story, "setting": "", "steady": True}
    return {**story, "beats": beats, "long": True}


def data_limit(beats):
    """How many data scenes a script may carry: never fewer than the template requires."""
    return max(1, len(beats) // 6, len((TEMPLATE or {}).get("requires") or []))


def direct_story(tokenizer, model, story, seed):
    """Chooses which lines get a close-up insert, a diagram or an object to pick up, and the sound of the place."""
    beats = story["beats"]
    lines = "\n".join(f"{i}. {beat['line']}" for i, beat in enumerate(beats, 1))
    inserts, diagrams, props = max(1, len(beats) // 5), max(1, len(beats) // 12), max(1, len(beats) // 14)
    wanted = [kind for kind in (TEMPLATE or {}).get("sceneTypes", {}).get("preferred", []) if kind in SHAPES]
    data_rules = ""
    if wanted:
        shapes = "\n".join(f"  {SHAPES[kind]}" for kind in wanted)
        data_rules = ("\n- Also reply with \"data\": a list of data scenes, using only these shapes:\n" + shapes +
                      "\n  A number must be one the script or source states, or a calculation from them; never invent one. "
                      f"At most {data_limit(beats)} data scenes, each only for a line that really states those numbers or steps. "
                      "Say what the scene must show: for a growth of money, the principal, the interest and the balance; "
                      "for a search, the array, the target, the midpoint and what is excluded.")
    required = (TEMPLATE or {}).get("requires") or []
    if required:
        data_rules += f"\n- This template needs at least one data scene of each of these types: {', '.join(required)}."
    if TEMPLATE and JOB.get("mood") is not False:
        allowed = [m for m in (TEMPLATE.get("look") or {}).get("allowedMoods", []) if m in MOOD_TABLE]
        data_rules += (f"\n- Also reply with \"looks\": one entry for EVERY line: {{\"line\": n, \"mood\": one of {allowed}, "
                       f"\"shot\": one of {SHOTS}, \"space\": one of {SPACES}}}. Choose the mood from what the whole scene is about and "
                       "where the story is going, not from single words. Change mood gradually. Medical, financial and factual "
                       "content stays calm and accurate: mood never changes what is true. \"space\" is where captions or charts will cover the picture.")
    schema_extra = ""
    if wanted:
        schema_extra += ',\n "data": [one scene per the shapes below]'
    if TEMPLATE and JOB.get("mood") is not False:
        schema_extra += ',\n "looks": [one entry per line]'
    chat = [{"role": "user", "content": f"""You are the director of a cartoon explainer video. Lines:
{lines}

Reply with JSON only:
{{"ambience": one of {AMBIENCES},
 "inserts": [{{"line": number, "scene": "extreme close-up picture of the exact thing the line describes"}}],
 "diagrams": [{{"line": number, "type": one of {DIAGRAMS}, "title": "2 to 4 words",
               "items": [{{"label": "1 to 3 words", "scene": "one simple object that stands for this step"}}]}}],
 "props": [{{"line": number, "object": "one small object a person can hold, named in the line"}}]{schema_extra}}}
Rules:
- At most {inserts} inserts: lines about something small or a detail worth looking at closely.
- At most {diagrams} diagrams, each with 2 to 4 items: "flow" for steps in order, "cycle" only when the
  last step leads back to the first, "compare" for two things side by side. Only for lines that really describe that.
- At most {props} props. Leave a list empty if nothing fits. Never use the same line twice.{data_rules}"""}]
    try:
        plan = parse(reply_to(tokenizer, model, chat, seed, 0))
        apply_direction(story, plan, inserts, diagrams, props)
    except (ValueError, KeyError, TypeError, AttributeError):
        traceback.print_exc()
        plan = {}
    if TEMPLATE and required:
        delivered = {b["diagram"]["type"] for b in beats if b.get("diagram")}
        if not set(required) <= delivered:
            # One focused retry: only the scenes the template needs, nothing else to distract the model.
            need = [kind for kind in required if kind not in delivered and kind in SHAPES]
            ask = [{"role": "user", "content": "Lines of a video script:\n" + lines + "\n\nReply with JSON only: {\"data\": [scenes]}.\n"
                    "Make one data scene for each of these types: " + ", ".join(need) + ", using these shapes:\n" +
                    "\n".join(f"  {SHAPES[k]}" for k in need) +
                    "\nUse only numbers the lines state or that follow from them by calculation. Pick a line that states them (not the first or last line)."}]
            try:
                again = parse(reply_to(tokenizer, model, ask, seed + 1, 0))
                taken = {i + 1 for i, b in enumerate(beats) if b.get("diagram")}
                free = lambda item: isinstance(item, dict) and isinstance(item.get("line"), int) and 1 < item["line"] < len(beats) and item["line"] not in taken
                apply_data(story, again.get("data") or [], taken, free, len(need))
            except (ValueError, KeyError, TypeError, AttributeError):
                traceback.print_exc()
    if TEMPLATE:
        # Every line gets a look: the director's where it is valid, the template's default where it is not.
        apply_looks(story, plan.get("looks") if isinstance(plan, dict) else None)


def apply_direction(story, plan, inserts, diagrams, props):
    """Takes only the parts of the director's plan that are sound."""
    beats = story["beats"]
    if plan.get("ambience") in AMBIENCES:
        story["ambience"] = plan["ambience"]
    taken = set()
    short = lambda value, words: isinstance(value, str) and value.isascii() and 0 < len(value.split()) <= words

    def free(item):
        # The first and last lines stay with the characters, and two special lines never touch.
        number = item.get("line") if isinstance(item, dict) else None
        return isinstance(number, int) and 1 < number < len(beats) and not {number - 1, number, number + 1} & taken

    if TEMPLATE:
        # The template's own scenes come first, so a picture flow never takes the line a required chart needs.
        apply_data(story, plan.get("data") or [], taken, free, data_limit(beats))
    count = 0
    for item in plan.get("diagrams") or []:
        steps = [step for step in (item.get("items") or []) if isinstance(step, dict) and short(step.get("label"), 4)
                 and short(step.get("scene"), 25)] if isinstance(item, dict) else []
        if count < diagrams and free(item) and item.get("type") in DIAGRAMS and 2 <= len(steps) <= 4:
            beat = beats[item["line"] - 1]
            title = item.get("title")
            beat["kind"] = "diagram"
            beat["diagram"] = {"type": item["type"], "title": title if short(title, 5) else "",
                               "items": [{"label": step["label"], "scene": step["scene"]} for step in steps]}
            taken.add(item["line"])
            count += 1
    count = 0
    for item in plan.get("inserts") or []:
        if count < inserts and free(item) and short(item.get("scene"), 30):
            beats[item["line"] - 1].update(kind="insert", scene=item["scene"])
            taken.add(item["line"])
            count += 1
    count = 0
    for item in plan.get("props") or []:
        if count < props and free(item) and short(item.get("object"), 8):
            beats[item["line"] - 1]["prop"] = {"name": item["object"]}
            taken.add(item["line"])
            count += 1


GROUND = {"text": ""}


# ---- Visual direction: moods, scene prompts, generation profiles, grading and image checks. ----
VISUAL = JOB.get("visual") or {}
MOOD_TABLE = VISUAL.get("moods") or {}
BASE_PROFILE = {"steps": 20, "guidance": 6.5, "width": 768, "height": 1344}
SHOTS = ["close-up", "medium", "wide"]
SPACES = ["upper", "lower", "left", "right", "none"]
GRADE_KEYS = ["brightness", "contrast", "saturation", "temperature", "vignette"]
NEUTRAL_GRADE = {"brightness": 1.0, "contrast": 1.0, "saturation": 1.0, "temperature": 0.0, "vignette": 0.0}
# Largest change of each grade channel between neighbouring lines, so the atmosphere moves gradually.
STEP_LIMIT = {"brightness": 0.06, "contrast": 0.06, "saturation": 0.08, "temperature": 6.0, "vignette": 0.1}
INTENSITY = {"low": 0.5, "normal": 1.0, "high": 1.5}


def clamp(value, low, high):
    return max(low, min(high, value))


def generation_profile():
    """The SDXL settings for this job. Without a template these are exactly the original fixed settings."""
    if not TEMPLATE:
        return dict(BASE_PROFILE)
    profiles, limits = VISUAL.get("profiles") or {}, VISUAL.get("limits") or {}
    chosen = dict(profiles.get(JOB.get("quality") or "balanced") or BASE_PROFILE)
    out = {}
    for key, fallback in BASE_PROFILE.items():
        value = chosen.get(key, fallback)
        low, high = limits.get(key, [value, value])
        value = clamp(float(value) if isinstance(value, (int, float)) else fallback, low, high)
        out[key] = int(round(value / 64) * 64) if key in ("width", "height") else (int(value) if key == "steps" else round(value, 2))
    return out


PROFILE = generation_profile()


def grade_bounds():
    bounds = VISUAL.get("protectBounds" if (TEMPLATE or {}).get("look", {}).get("protect") else "gradeBounds") or {}
    return {key: bounds.get(key, [NEUTRAL_GRADE[key], NEUTRAL_GRADE[key]]) for key in GRADE_KEYS}


def grade_for(mood):
    """Numbers for the browser: the domain's base grade combined with the mood, scaled by intensity and clamped."""
    look = (TEMPLATE or {}).get("look") or {}
    base = {**NEUTRAL_GRADE, **(look.get("grading") or {})}
    shift = {**NEUTRAL_GRADE, **((MOOD_TABLE.get(mood) or {}).get("grade") or {})}
    scale = INTENSITY.get(JOB.get("intensity") or "normal", 1.0)
    bounds, out = grade_bounds(), {}
    for key in GRADE_KEYS:
        if key in ("temperature", "vignette"):
            value = base[key] + (shift[key] - NEUTRAL_GRADE[key]) * scale
            value = max(value, shift[key] * scale) if key == "vignette" else value
        else:
            value = base[key] * (1 + (shift[key] - 1) * scale)
        out[key] = round(clamp(value, *bounds[key]), 3)
    return out


def smooth_grades(beats):
    """No abrupt exposure or saturation jump between neighbouring lines."""
    previous = None
    for beat in beats:
        current = (beat.get("look") or {}).get("grade")
        if not current:
            continue
        if previous:
            for key in GRADE_KEYS:
                current[key] = round(clamp(current[key], previous[key] - STEP_LIMIT[key], previous[key] + STEP_LIMIT[key]), 3)
        previous = current


def apply_looks(story, plan):
    """The director's mood, shot and free space for each line, kept only where valid. Every line gets a look."""
    look = (TEMPLATE or {}).get("look") or {}
    allowed = [mood for mood in look.get("allowedMoods", []) if mood in MOOD_TABLE] or ["neutral"]
    default = look.get("defaultMood") if look.get("defaultMood") in MOOD_TABLE else allowed[0]
    wanted = {}
    for item in plan if isinstance(plan, list) else []:
        if isinstance(item, dict) and isinstance(item.get("line"), int) and 1 <= item["line"] <= len(story["beats"]):
            wanted[item["line"]] = item
    automatic = JOB.get("mood") is not False
    for number, beat in enumerate(story["beats"], 1):
        item = wanted.get(number, {}) if automatic else {}
        mood = item.get("mood") if item.get("mood") in allowed else default
        shot = item.get("shot") if item.get("shot") in SHOTS else ("close-up" if beat.get("kind") == "insert" else "medium")
        space = item.get("space") if item.get("space") in SPACES else "lower"
        beat["look"] = {"mood": mood, "shot": shot, "space": space, "grade": grade_for(mood)}
    smooth_grades(story["beats"])


def scene_prompt(story, beat):
    """One SDXL prompt for one line, from the scene, the template's look and the mood. No numbers, formulas or labels are requested."""
    look = (TEMPLATE or {}).get("look") or {}
    mood = MOOD_TABLE.get((beat.get("look") or {}).get("mood") or "") or {}
    shot = (beat.get("look") or {}).get("shot", "medium")
    space = (beat.get("look") or {}).get("space", "lower")
    reserve = {"upper": "empty space in the upper third for a title", "lower": "empty space in the lower third for captions",
               "left": "empty space on the left for labels", "right": "empty space on the right for labels",
               "none": "balanced composition"}[space]
    close = beat.get("kind") == "insert"
    house = "flat cartoon illustration, vivid colours, clean bold shapes" + ("" if close else ", storybook background art, wide open empty foreground")
    parts = [str(beat.get("scene", ""))[:140], house, str(story.get("setting", ""))[:50], look.get("world", ""),
             mood.get("lighting", ""), mood.get("colour", ""), f"{shot} shot", reserve, look.get("templateStyle", "")]
    return ", ".join(part for part in parts if part)


def scene_negative(beat):
    extra = "important subject hidden by caption area, subject cut off at the edge, text, numbers, formulas, chart labels"
    return f"man, woman, girl, boy, child, portrait, human figure, doctor, chef, worker, blood, {AVOID}, {extra}"


def image_metrics(image):
    """Cheap technical measures of one picture. They say nothing about whether the content is correct."""
    import numpy as np
    from PIL import ImageFilter
    small = image.convert("RGB").resize((192, 336))
    pixels = np.asarray(small, dtype=np.float32) / 255.0
    luminance = pixels @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    highest, lowest = pixels.max(axis=2), pixels.min(axis=2)
    saturation = float(np.mean((highest - lowest) / np.maximum(highest, 1e-4)))
    edges = np.asarray(small.convert("L").filter(ImageFilter.FIND_EDGES), dtype=np.float32)[3:-3, 3:-3]  # the filter marks the border itself
    shrunk = np.asarray(small.convert("L").resize((24, 42)), dtype=np.float32).flatten()
    average = shrunk.mean()
    return {"brightness": float(luminance.mean()), "contrast": float(luminance.std()), "saturation": saturation,
            "highlights": float((luminance > 0.97).mean()), "shadows": float((luminance < 0.03).mean()),
            "sharpness": float(edges.var()), "hash": "".join("1" if value > average else "0" for value in shrunk[::6])}


def image_flags(metrics, size=None, wanted=None):
    flags = []
    if metrics["brightness"] < 0.12:
        flags.append("too dark")
    if metrics["brightness"] > 0.9:
        flags.append("too bright")
    if metrics["contrast"] < 0.05:
        flags.append("flat, no contrast")
    if metrics["highlights"] > 0.35:
        flags.append("highlight clipping")
    if metrics["shadows"] > 0.4:
        flags.append("shadow clipping")
    if metrics["saturation"] > 0.85:
        flags.append("oversaturated")
    if metrics["sharpness"] < 8:
        flags.append("blurry")
    if size and wanted and abs(size[0] / size[1] - wanted[0] / wanted[1]) > 0.02:
        flags.append("wrong aspect ratio")
    return flags


def similar_pictures(a, b):
    return sum(x != y for x, y in zip(a["hash"], b["hash"])) <= 1


def check_pictures(story):
    """Technical checks on every painted picture. Records them; returns the lines that should be painted again."""
    from PIL import Image
    previous, again, report = None, [], []
    for i, beat in enumerate(story["beats"]):
        name = beat.get("image")
        entry = {"line": i + 1, "file": name, "flags": []}
        try:
            with Image.open(name) as opened:
                opened.load()
                metrics = image_metrics(opened)
                entry["flags"] = image_flags(metrics, opened.size, (PROFILE["width"], PROFILE["height"]))
                entry["metrics"] = {key: round(value, 4) for key, value in metrics.items() if key != "hash"}
                if previous and similar_pictures(previous, metrics) and not beat.get("narrated"):
                    entry["flags"].append("nearly identical to the previous background")
                previous = metrics
        except Exception as error:
            entry["flags"] = [f"missing or corrupted: {type(error).__name__}"]
        if [flag for flag in entry["flags"] if not flag.startswith("nearly")]:
            again.append(i)
        report.append(entry)
    story["imageChecks"] = {"checked": len(report), "failed": len(again), "details": report,
                            "note": "Technical checks only. A picture can pass them and still show something wrong."}
    return again


def cleaner_prompt(prompt, flags):
    """Plain-language fixes for a picture that failed a technical check."""
    fixes = {"too dark": "well lit, bright even light", "too bright": "soft balanced exposure", "blurry": "sharp focus, crisp detail",
             "flat, no contrast": "clear tonal contrast", "oversaturated": "natural colours", "highlight clipping": "soft highlights",
             "shadow clipping": "open shadows"}
    return prompt + ", " + ", ".join(fixes[flag] for flag in flags if flag in fixes)


# ---- Template capability, symbolic mathematics and the facts ledger. ----
SHAPES = {
    "counter": '{"line": n, "type": "counter", "title": "...", "currency": "USD", "assumption": "...", "items": [{"label": "...", "value": number}]}',
    "growth": '{"line": n, "type": "growth", "title": "...", "currency": "USD", "names": ["compound", "simple"], "items": [{"label": "...", "value": number, "plain": number}]}',
    "line": '{"line": n, "type": "line", "title": "...", "currency": "USD", "unit": "...", "xLabel": "...", "labels": ["0", "5"], "series": [{"name": "...", "values": [numbers]}]}',
    "area": '{"line": n, "type": "area", "title": "...", "labels": ["..."], "series": [{"name": "...", "values": [numbers]}]}',
    "donut": '{"line": n, "type": "donut", "title": "...", "items": [{"label": "...", "value": number}]}',
    "waterfall": '{"line": n, "type": "waterfall", "title": "...", "currency": "USD", "items": [{"label": "...", "value": number, "kind": "total" or "delta"}]}',
    "table": '{"line": n, "type": "table", "title": "...", "columns": ["..."], "rows": [["..."]]}',
    "timeline": '{"line": n, "type": "timeline", "title": "...", "scale": "proportional", "items": [{"label": "1440 event", "note": "..."}]}',
    "source": '{"line": n, "type": "source", "title": "...", "cards": [{"kind": "source" or "evidence", "title": "...", "source": "...", "year": number}]}',
    "equation": '{"line": n, "type": "equation", "title": "...", "steps": [{"math": "x^{2} - 5x + 6 = 0", "note": "..."}], "check": {"math": "...", "note": "..."}}',
    "plot": '{"line": n, "type": "plot", "title": "...", "fn": "quadratic" or "linear" or "exp", "params": [numbers], "range": [low, high]}',
    "array": '{"line": n, "type": "array", "title": "...", "array": [sorted numbers], "target": number, "steps": [{"lo": i, "hi": i, "mid": i, "note": "..."}]}',
    "code": '{"line": n, "type": "code", "title": "...", "lines": ["code"], "trace": [{"line": index, "vars": {"name": value}, "note": "..."}]}',
    "network": '{"line": n, "type": "network", "title": "...", "nodes": [{"id": "a", "label": "...", "kind": "client|gateway|service|queue|cache|database"}], "edges": [{"from": "a", "to": "b"}], "packets": [{"label": "...", "path": ["a", "b"]}]}',
    "split": '{"line": n, "type": "split", "title": "...", "currency": "USD", "left": {"title": "...", "items": [{"label": "Year 5", "value": number}]}, "right": {...same labels...}}',
    "moneyflow": '{"line": n, "type": "moneyflow", "title": "...", "currency": "USD", "items": [{"label": "...", "value": number}]}',
    "map": '{"line": n, "type": "map", "title": "...", "highlight": ["country name"], "route": ["place name", "place name"], "markers": ["place name"]}  (names ONLY from the lists you are given; no coordinates)',
    "anatomy": '{"line": n, "type": "anatomy", "title": "...", "highlight": ["organ id"], "flow": "digestion" or "circulation" or "breathing", "magnify": "organ id"}  (ids only from the given list)',
    "exploded": '{"line": n, "type": "exploded", "title": "...", "assembly": "piston" or "gears", "highlight": ["part id"]}',
    "cutaway": '{"line": n, "type": "cutaway", "title": "...", "assembly": "piston" or "gears", "highlight": ["part id"]}',
    "pose": '{"line": n, "type": "pose", "title": "...", "sequence": ["pose id"], "highlight": ["joint id"]}  (ids only from the given list)',
    "flow": '{"line": n, "type": "flow", "title": "...", "items": [{"label": "short step", "note": "optional"}]}',
    "cycle": '{"line": n, "type": "cycle", "title": "...", "items": [{"label": "step"}]}',
    "compare": '{"line": n, "type": "compare", "title": "...", "items": [{"label": "A", "note": "..."}, {"label": "B", "note": "..."}]}',
    "dashboard": '{"line": n, "type": "dashboard", "title": "...", "kpis": [{"label": "...", "value": "text", "delta": "+5%"}], "labels": ["..."], "values": [numbers]}',
}


def tex_to_sympy(text):
    """A step of the supported TeX subset as a sympy expression. Raises ValueError if it cannot be read exactly."""
    import sympy
    from sympy.parsing.sympy_parser import implicit_multiplication_application, parse_expr, standard_transformations
    source = str(text)
    for old, new in (("\\cdot", "*"), ("\\times", "*"), ("\\div", "/"), ("^{", "**("), ("\u2212", "-")):
        source = source.replace(old, new)
    source = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", r"((\1)/(\2))", source)
    source = re.sub(r"\\sqrt\{([^{}]*)\}", r"sqrt(\1)", source)
    # Closing braces of exponents become closing brackets.
    source = source.replace("}", ")")
    if re.search(r"[\\{}]", source) or re.search(r"[A-Za-z]{2,}", re.sub(r"sqrt", "", source)):
        raise ValueError("unsupported notation")
    try:
        return parse_expr(source, transformations=standard_transformations + (implicit_multiplication_application,), evaluate=True), sympy
    except Exception as error:
        raise ValueError(str(error))


def equation_solutions(step):
    """The set of solutions of one step: "L = R", "x = 2 or x = 3", or a bare expression (returned as itself)."""
    import sympy
    parts = [part.strip() for part in re.split(r"\\quad\s*\\text\{or\}\s*\\quad|\\text\{or\}|\bor\b", step) if part.strip()]
    roots = set()
    for part in parts:
        if "=" not in part:
            raise ValueError("not an equation")
        left, right = part.split("=", 1)
        lhs, _ = tex_to_sympy(left)
        rhs, _ = tex_to_sympy(right)
        symbols = sorted((lhs - rhs).free_symbols, key=str)
        if not symbols:
            roots.add(("truth", bool(sympy.simplify(lhs - rhs) == 0)))
            continue
        for value in sympy.solve(sympy.Eq(lhs, rhs), symbols[0]):
            roots.add((str(symbols[0]), sympy.nsimplify(value)))
    return roots


def verify_equation_chain(steps, check=None):
    """Each step must have the same solutions as the first; a check row must be a true statement. Returns (ok, notes)."""
    try:
        base = equation_solutions(steps[0]["math"])
    except Exception as error:
        return False, [f"first step cannot be verified symbolically ({error})"]
    notes = []
    for number, step in enumerate(steps[1:], 2):
        try:
            same = equation_solutions(step["math"]) == base
        except Exception as error:
            return False, [f"step {number} cannot be verified symbolically ({error})"]
        if not same:
            notes.append(f"step {number} does not follow from step 1")
    if check:
        try:
            if equation_solutions(check["math"]) != {("truth", True)}:
                notes.append("the check row is not a true statement")
        except Exception as error:
            notes.append(f"the check row cannot be verified ({error})")
    return not notes, notes


def verify_binary_search(array, target, steps):
    """Replays the search and compares every state shown."""
    if array != sorted(array):
        return False
    lo, hi = 0, len(array) - 1
    for step in steps:
        if lo > hi:
            return False
        mid = (lo + hi) // 2
        if (step["lo"], step["hi"], step["mid"]) != (lo, hi, mid):
            return False
        if array[mid] == target:
            return step is steps[-1]
        lo, hi = (mid + 1, hi) if array[mid] < target else (lo, mid - 1)
    return True


def known_figures():
    """Figures a scene may show: the given ones, rounded forms, and compound balances calculated from them."""
    reach = numbers(GROUND["text"])
    known = {value for value, _ in reach}
    return known | {float(round(v)) for v in known} | derived_figures(GROUND["text"])


def grounded(value, known):
    return any(abs(value - k) <= max(0.005, abs(k) * 0.0005) for k in known)


def library_scene(kind, item):
    """A scene that only names things from the libraries the browser draws. Anything else, and the scene is dropped."""
    libs, names = VISUAL.get("libraries") or {}, VISUAL.get("gazetteer") or {}
    pick = lambda value, allowed, high: isinstance(value, list) and len(value) <= high and all(isinstance(v, str) and v in allowed for v in value)
    out = {}
    if kind == "map":
        for key, allowed, high in (("highlight", names.get("countries", []), 8), ("route", names.get("places", []), 6), ("markers", names.get("places", []), 8)):
            if key in item:
                if not pick(item[key], allowed, high):
                    return None
                out[key] = item[key]
        return out if out else None
    if kind == "anatomy":
        if "highlight" in item and not pick(item["highlight"], libs.get("organs", []), 4):
            return None
        if item.get("flow") not in (None, *libs.get("flows", [])) or item.get("magnify") not in (None, *libs.get("organs", [])):
            return None
        out = {k: item[k] for k in ("highlight", "flow", "magnify") if item.get(k)}
        return out if out else None
    if kind in ("exploded", "cutaway"):
        parts = (libs.get("assemblies") or {}).get(item.get("assembly"))
        if not parts or ("highlight" in item and not pick(item["highlight"], parts, 3)):
            return None
        return {"assembly": item["assembly"], **({"highlight": item["highlight"]} if item.get("highlight") else {})}
    if kind == "pose":
        if not pick(item.get("sequence"), libs.get("poses", []), 3) or not item["sequence"] or ("highlight" in item and not pick(item["highlight"], libs.get("joints", []), 4)):
            return None
        return {"sequence": item["sequence"], **({"highlight": item["highlight"]} if item.get("highlight") else {})}
    return None


def data_scene(item):
    """A data scene the code can stand behind, or None. Numbers must come from the source or a calculation;
    equations are checked symbolically and a binary search is replayed."""
    kinds = [kind for kind in (TEMPLATE or {}).get("sceneTypes", {}).get("preferred", []) if kind in SHAPES]
    if not isinstance(item, dict) or item.get("type") not in kinds:
        return None
    kind = item["type"]
    known = known_figures()
    text = lambda value, words=10: isinstance(value, str) and value.isascii() and 0 < len(value.split()) <= words
    number = lambda value: isinstance(value, (int, float)) and not isinstance(value, bool) and value == value and abs(value) <= 1e12
    true_to_source = lambda value: number(value) and grounded(value, known)
    scene = {"type": kind, "title": item["title"] if text(item.get("title"), 7) else ""}
    for field in ("currency", "unit", "xLabel", "assumption", "scale"):
        if isinstance(item.get(field), str) and item[field].isascii() and len(item[field]) <= 120:
            scene[field] = item[field]
    rows = item.get("items")
    try:
        if kind in ("counter", "moneyflow", "donut", "growth"):
            if not isinstance(rows, list) or not 2 <= len(rows) <= 6 or not all(isinstance(r, dict) and text(r.get("label"), 6) and true_to_source(r.get("value")) for r in rows):
                return None
            if kind == "growth":
                if not all(true_to_source(r.get("plain")) for r in rows) or not (isinstance(item.get("names"), list) and len(item["names"]) == 2):
                    return None
                scene["names"] = [str(n)[:30] for n in item["names"]]
            scene["items"] = [{k: r[k] for k in ("label", "value", "plain", "note") if k in r} for r in rows]
        elif kind in ("line", "area"):
            labels, series = item.get("labels"), item.get("series")
            if not (isinstance(labels, list) and 2 <= len(labels) <= 12 and isinstance(series, list) and 1 <= len(series) <= 4):
                return None
            if not all(isinstance(s, dict) and text(s.get("name"), 4) and isinstance(s.get("values"), list) and len(s["values"]) == len(labels) and all(true_to_source(v) for v in s["values"]) for s in series):
                return None
            scene["labels"] = [str(label)[:16] for label in labels]
            scene["series"] = [{"name": s["name"], "values": s["values"]} for s in series]
        elif kind == "waterfall":
            if not isinstance(rows, list) or not 3 <= len(rows) <= 8 or not all(isinstance(r, dict) and text(r.get("label"), 4) and number(r.get("value")) and grounded(abs(r["value"]), known) and r.get("kind") in ("total", "delta") for r in rows):
                return None
            if rows[0]["kind"] != "total":
                return None
            running = rows[0]["value"]
            for r in rows[1:]:
                running = r["value"] if r["kind"] == "total" else running + r["value"]
                if r["kind"] == "total" and not close(running, r["value"]):
                    return None
            if rows[-1]["kind"] == "total" and not close(sum(r["value"] for r in rows[1:-1]) + rows[0]["value"], rows[-1]["value"]):
                return None
            scene["items"] = [{"label": r["label"], "value": r["value"], "kind": r["kind"]} for r in rows]
        elif kind == "table":
            cols, body = item.get("columns"), item.get("rows")
            if not (isinstance(cols, list) and 2 <= len(cols) <= 4 and isinstance(body, list) and 1 <= len(body) <= 7):
                return None
            if not all(isinstance(r, list) and len(r) == len(cols) and all(isinstance(c, str) and c.isascii() and len(c) <= 28 for c in r) for r in body):
                return None
            for r in body:
                for cell in r:
                    if any(not grounded(v, known) for v, _ in numbers(cell)):
                        return None
            scene["columns"], scene["rows"] = [str(c)[:20] for c in cols], body
        elif kind == "timeline":
            if not isinstance(rows, list) or not 2 <= len(rows) <= 6 or not all(isinstance(r, dict) and text(r.get("label"), 12) for r in rows):
                return None
            for r in rows:
                years = re.findall(r"\b(?:1[0-9]|20)\d\d\b|\b\d{1,4}\s?(?:BC|BCE|AD|CE)\b", r["label"])
                if not years or any(year not in GROUND["text"] for year in years):
                    return None
            scene["items"] = [{k: r[k] for k in ("label", "note", "icon") if isinstance(r.get(k), str) and r[k].isascii()} for r in rows]
        elif kind == "source":
            cards = item.get("cards")
            if not isinstance(cards, list) or not 1 <= len(cards) <= 3:
                return None
            ok = []
            for c in cards:
                if not (isinstance(c, dict) and text(c.get("title"), 24) and text(c.get("source"), 10) and c.get("kind") in ("source", "evidence", "claim")):
                    return None
                # A source card may only cite something that was supplied, or a calculation made here.
                if c["source"] != "Calculated in code" and c["source"].lower() not in GROUND["text"].lower():
                    return None
                ok.append({k: c[k] for k in ("kind", "title", "source", "year", "note") if k in c})
            scene["cards"] = ok
        elif kind == "equation":
            steps = item.get("steps")
            if not isinstance(steps, list) or not 2 <= len(steps) <= 5 or not all(isinstance(s, dict) and isinstance(s.get("math"), str) for s in steps):
                return None
            good, notes = verify_equation_chain(steps, item.get("check") if isinstance(item.get("check"), dict) else None)
            if not good:
                return None
            scene["steps"] = [{"math": s["math"][:120], **({"note": s["note"][:70]} if isinstance(s.get("note"), str) else {})} for s in steps]
            if isinstance(item.get("check"), dict):
                scene["check"] = {"math": item["check"]["math"][:120], **({"note": item["check"]["note"][:70]} if isinstance(item["check"].get("note"), str) else {})}
            scene["verified"] = "sympy"
        elif kind == "plot":
            params = item.get("params")
            sizes = {"quadratic": 3, "linear": 2, "exp": 2}
            if item.get("fn") not in sizes or not isinstance(params, list) or len(params) != sizes[item["fn"]] or not all(number(v) for v in params):
                return None
            rng = item.get("range")
            if not (isinstance(rng, list) and len(rng) == 2 and all(number(v) for v in rng) and rng[0] < rng[1] <= rng[0] + 40):
                return None
            scene.update(fn=item["fn"], params=params, range=rng)
            if item["fn"] == "quadratic":
                import sympy
                x = sympy.symbols("x")
                roots = [r for r in sympy.solve(params[0] * x ** 2 + params[1] * x + params[2], x) if r.is_real and rng[0] <= float(r) <= rng[1]]
                # The marked points are the real roots, computed here; the model's own points are ignored.
                scene["points"] = [{"x": float(r), "label": f"x = {sympy.nsimplify(r)}"} for r in roots][:4]
        elif kind == "array":
            array, target, steps = item.get("array"), item.get("target"), item.get("steps")
            if not (isinstance(array, list) and 3 <= len(array) <= 16 and all(number(v) for v in array) and number(target) and isinstance(steps, list) and 1 <= len(steps) <= 6):
                return None
            if not all(isinstance(s, dict) and all(isinstance(s.get(k), int) for k in ("lo", "hi", "mid")) for s in steps) or not verify_binary_search(array, target, steps):
                return None
            scene.update(array=array, target=target, steps=[{k: s[k] for k in ("lo", "hi", "mid", "note") if k in s} for s in steps])
        elif kind == "code":
            lines, trace = item.get("lines"), item.get("trace")
            if not (isinstance(lines, list) and 2 <= len(lines) <= 14 and all(isinstance(l, str) and len(l) <= 56 and l.isascii() for l in lines) and isinstance(trace, list) and 1 <= len(trace) <= 8):
                return None
            if not all(isinstance(t, dict) and isinstance(t.get("line"), int) and 0 <= t["line"] < len(lines) and isinstance(t.get("vars"), dict) for t in trace):
                return None
            scene.update(lines=lines, trace=[{k: t[k] for k in ("line", "vars", "note") if k in t} for t in trace])
            scene["verified"] = "not executed"
        elif kind == "network":
            scene.update({k: item.get(k) for k in ("nodes", "edges", "packets")})
            if not all(isinstance(scene[k], list) for k in ("nodes", "edges", "packets")):
                return None
        elif kind == "split":
            left, right = item.get("left"), item.get("right")
            if not all(isinstance(side, dict) and text(side.get("title"), 4) and isinstance(side.get("items"), list) and 1 <= len(side["items"]) <= 6 for side in (left, right)):
                return None
            if not all(text(r.get("label"), 4) and true_to_source(r.get("value")) for side in (left, right) for r in side["items"]) or [r["label"] for r in left["items"]] != [r["label"] for r in right["items"]]:
                return None
            scene.update(left=left, right=right)
        elif kind in ("map", "anatomy", "exploded", "cutaway", "pose"):
            scene.update(library_scene(kind, item) or {"invalid": True})
            if scene.get("invalid"):
                return None
        elif kind in ("flow", "cycle", "compare"):
            steps = item.get("items")
            sizes = {"flow": (2, 5), "cycle": (3, 6), "compare": (2, 2)}[kind]
            if not isinstance(steps, list) or not sizes[0] <= len(steps) <= sizes[1] or not all(isinstance(r, dict) and text(r.get("label"), 6) for r in steps):
                return None
            scene["items"] = [{"label": r["label"], **({"note": r["note"][:90]} if isinstance(r.get("note"), str) and r["note"].isascii() else {})} for r in steps]
        elif kind == "dashboard":
            kpis, labels, values = item.get("kpis"), item.get("labels"), item.get("values")
            if not (isinstance(kpis, list) and 2 <= len(kpis) <= 4 and isinstance(labels, list) and isinstance(values, list) and len(labels) == len(values) >= 3 and all(true_to_source(v) for v in values)):
                return None
            scene.update(kpis=kpis, labels=[str(l)[:12] for l in labels], values=values)
        else:
            return None
    except (KeyError, TypeError, ValueError):
        return None
    return scene


def claim_kind(line, source):
    """How well a line is backed: given by the author, calculated here, marked hypothetical, or unsupported / unverified."""
    found = numbers(line)
    given = {v for v, _ in numbers("\n".join([figures_given(), str(JOB.get("text") or "")]))}
    if re.search(r"\b(hypothetical|for example|suppose|imagine|let's say)\b", line, re.I):
        return "hypothetical"
    if found:
        values = {v for v, _ in found}
        if values <= given:
            return "user-provided"
        if all(grounded(v, known_figures()) for v in values):
            return "calculated"
        return "unsupported"
    words = content(line)
    if source and words and len(words & content(source)) >= max(2, len(words) // 2):
        return "source-supported"
    return "unverified"


def capability_report(story):
    """Which of the template's required scene types were actually delivered. Missing ones are not hidden behind plain pictures."""
    required = (TEMPLATE or {}).get("requires") or []
    delivered = {(b.get("diagram") or {}).get("type") for b in story["beats"] if b.get("kind") == "diagram"}
    # A template needs each required type once; split and dashboard-style needs are met by their own type only.
    missing = [r for r in required if r not in delivered]
    return {"required": required, "delivered": sorted(d for d in delivered if d), "missing": missing, "ok": not missing}


def apply_data(story, plan, taken, free, limit):
    """Adds the data scenes that pass. They need no painting of their own: they share one background."""
    count = 0
    for item in plan:
        if count >= limit or not free(item):
            continue
        scene = data_scene(item)
        if not scene:
            print(f"data scene refused: {json.dumps(item)[:400]}", flush=True)
        if scene:
            beat = story["beats"][item["line"] - 1]
            beat["kind"] = "diagram"
            beat["diagram"] = scene
            beat["scene"] = story.get("setting") or beat["scene"]
            taken.add(item["line"])
            count += 1


def narrate_only(story):
    """A character-free template: one narrator's voice, and every line shown as a picture or diagram with nobody in front."""
    cast = story.get("cast") or []
    if not cast:
        return
    narrator = cast[0]["name"]
    story["cast"] = cast[:1]
    for beat in story["beats"]:
        beat["speaker"] = narrator
        if beat.get("kind") != "diagram":
            beat["kind"] = "insert"
            beat["narrated"] = True
        beat.pop("prop", None)


def template_report(story, source):
    """Runs the template checks, records them in the story and returns the warnings to show."""
    if not TEMPLATE:
        return []
    if TEMPLATE.get("characters") == "none":
        narrate_only(story)
    story["template"] = {"id": TEMPLATE.get("id"), "version": TEMPLATE.get("version"), "narration": TEMPLATE.get("narrationMode"),
                         "design": TEMPLATE.get("design"), "profile": PROFILE, "quality": JOB.get("quality") or "balanced",
                         "intensity": JOB.get("intensity") or "normal", "mood": JOB.get("mood") is not False}
    found = validate_story(story, source)
    clock(f"template checks: {len(found)} notes, {story['validation']['seconds']}s")
    return [("CRITICAL " if note in story["validation"]["blocking"] else "") + note for note in found]


def enforce_validation(tokenizer, model, story, source, seed, rounds=2):
    """Critical findings control the job: rewrite the named lines, check again, and stop before any painting if they stay.
    The first and last states are saved so the owner can see what changed."""
    warnings = template_report(story, source)
    if not TEMPLATE:
        return warnings
    story["validation"]["history"] = [{"round": 0, "blocking": list(story["validation"]["blocking"])}]
    for turn in range(1, rounds + 1):
        blocking = story["validation"]["blocking"]
        if not blocking:
            break
        wanted = sorted({int(m.group(1)) for note in blocking for m in [re.match(r"line (\d+)", note)] if m})
        if not wanted:
            break
        with open("story-before-correction.json", "w") as out:
            json.dump(story, out)
        listing = "\n".join(f'{n}: "{story["beats"][n - 1]["line"]}"' for n in wanted if n <= len(story["beats"]))
        chat = [{"role": "user", "content": f"""A reviewer found these problems in a script:
{chr(10).join(blocking)}

Source and checked figures:
{GROUND["text"][:5000]}

Rewrite ONLY these lines so they are correct, each 5 to 20 words, plain ASCII, using only figures from the source or calculated from it.
{listing}
Reply with JSON only: {{"fixes": [{{"line": n, "fixed": "..."}}]}}"""}]
        try:
            fixes = parse(reply_to(tokenizer, model, chat, seed + 31 * turn, 0)).get("fixes") or []
        except (ValueError, AttributeError, KeyError, TypeError):
            fixes = []
        for item in fixes:
            if isinstance(item, dict) and isinstance(item.get("line"), int) and item["line"] in wanted and item["line"] <= len(story["beats"]):
                fixed = str(item.get("fixed", "")).strip()
                if 5 <= len(fixed.split()) <= 20 and fixed.isascii() and not odd_figures(fixed):
                    story.setdefault("corrections", []).append(f'line {item["line"]} became "{fixed}" (critical check)')
                    story["beats"][item["line"] - 1]["line"] = fixed
        warnings = template_report(story, source)
        story["validation"]["history"] = (story["validation"].get("history") or []) + [{"round": turn, "blocking": list(story["validation"]["blocking"])}]
    story["validation"]["history"] = story["validation"].get("history") or []
    capability = capability_report(story)
    story["template"]["capability"] = capability
    if capability["missing"]:
        story["template"]["complete"] = False
        warnings.append("INCOMPLETE: this template needs " + ", ".join(capability["missing"]) + " scenes the script did not deliver")
    if story["validation"]["blocking"]:
        story["error"] = "Stopped before painting: " + "; ".join(story["validation"]["blocking"][:3])
        clock("critical validation failed: no images generated for this script")
    return warnings


def write_stories():
    tokenizer, model, writer = load_writer()
    clock("writer loaded")
    stories = []
    for n, topic in enumerate(JOB["topics"]):
        if JOB.get("text"):
            # The author's own text is the only source: nothing is looked up.
            source = ("The author's own text. Tell this: keep its names, numbers and claims exactly, "
                      "and add nothing from elsewhere.\n\n" + JOB["text"])
            sources = []
        else:
            source, sources = wikipedia(topic, article_titles(tokenizer, model, topic, JOB["seed"]))
        if figures_given():
            source = f"Checked figures, quote them exactly:\n{figures_given()}\n\n{source[:6800]}"
        request = f"Topic: {topic}" + (f"\n\nSource text:\n{source}" if source else "")
        if JOB.get("seconds", 0) > 75:
            # Reason first, then write: the story only tells what the reasoning found to be true.
            logic = reason(tokenizer, model, topic, source, JOB["seed"] + n * 1000 + 500)
            clock("reasoning done" if logic else "reasoning failed, writing from the source alone")
            story = write_long(tokenizer, model, topic, source, JOB["seed"] + n * 1000, logic)
            if story is None:
                stories.append({"topic": topic, "error": "The writer did not produce enough script"})
            else:
                story["logic"] = logic
                warnings = correct(tokenizer, model, story, (brief_text(logic) + "\n\n" + source) if logic else source, JOB["seed"])
                GROUND["text"] = "\n".join([topic, source, figures_given(), brief_text(logic)])
                direct_story(tokenizer, model, story, JOB["seed"])
                if JOB.get("chart"):
                    apply_chart(story, JOB["chart"])
                warnings += figure_warnings(story)
                warnings += enforce_validation(tokenizer, model, story, source, JOB["seed"])
                stories.append({**story, "topic": topic, "writer": writer, "sources": sources, "warnings": warnings})
            print(f"written {n + 1}/{len(JOB['topics'])}", flush=True)
            continue
        chat = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": request}]
        # best: (story, warnings); a later script replaces an earlier one only if it is better.
        best, problem = None, "no reply"
        for attempt in range(5):
            reply = reply_to(tokenizer, model, chat, JOB["seed"] + n * 10 + attempt, 0.7)
            try:
                story = tidy(parse(reply))
                problem = check(story)
                if check(story, strict=False) is None:
                    # Facts are checked even when a style rule is still broken.
                    doubted = doubts(tokenizer, model, story, source, JOB["seed"])
                    warnings = ([problem] if problem else []) + doubted
                    # Fewer rule breaks first, then fewer doubtful facts.
                    score = (bool(problem), len(doubted))
                    if best is None or score < best[0]:
                        best = (score, story, warnings)
                    if not warnings:
                        break
                    problem = "; ".join(warnings)
            except ValueError:
                problem = "the reply was not valid JSON"
            print(f"topic {n} attempt {attempt}: {problem}", flush=True)
            chat = chat[:2] + [{"role": "assistant", "content": reply},
                               {"role": "user", "content": f"Rejected: {problem}. Send the whole corrected JSON."}]
        if best is None:
            stories.append({"topic": topic, "error": f"The writer did not produce a usable script: {problem}"})
        else:
            warnings = correct(tokenizer, model, best[1], source, JOB["seed"])
            GROUND["text"] = "\n".join([topic, source, figures_given()])  # figures the author put in the topic are given too
            direct_story(tokenizer, model, best[1], JOB["seed"])
            if JOB.get("chart"):
                apply_chart(best[1], JOB["chart"])
            warnings += figure_warnings(best[1])
            warnings += enforce_validation(tokenizer, model, best[1], source, JOB["seed"])
            stories.append({**best[1], "topic": topic, "writer": writer, "sources": sources, "warnings": warnings})
        print(f"written {n + 1}/{len(JOB['topics'])}", flush=True)
    del model, tokenizer
    gc.collect()
    torch.cuda.empty_cache()
    clock("scripts written")
    return stories


def free():
    gc.collect()
    torch.cuda.empty_cache()


def load_painters():
    """One image model on each GPU."""
    from diffusers import AutoencoderKL, DPMSolverMultistepScheduler, StableDiffusionXLPipeline
    pipes = []
    for device in range(max(1, torch.cuda.device_count())):
        # This decoder works at half precision, which is several seconds faster for every picture.
        vae = AutoencoderKL.from_pretrained(DECODER, dtype=torch.float16)
        pipe = StableDiffusionXLPipeline.from_pretrained(PAINTER, vae=vae, dtype=torch.float16, variant="fp16",
                                                         use_safetensors=True)
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)
        pipe.to(f"cuda:{device}")
        pipe.set_progress_bar_config(disable=True)
        pipes.append(pipe)
    return pipes


def paint_all(tasks):
    """tasks: [{prompt, width, height, seed}]. Both GPUs work through them; each gets "image" or "failed"."""
    if not tasks:
        return
    pipes = load_painters()
    waiting = queue.Queue()
    for task in tasks:
        waiting.put(task)

    def work(device):
        while True:
            try:
                task = waiting.get_nowait()
            except queue.Empty:
                return
            try:
                task["image"] = pipes[device](
                    prompt=task["prompt"], negative_prompt=task.get("negative", AVOID), width=task["width"], height=task["height"],
                    num_inference_steps=task.get("steps", STEPS), guidance_scale=task.get("guidance", 6.5),
                    generator=torch.Generator(f"cuda:{device}").manual_seed(task["seed"])).images[0]
            except Exception as error:
                traceback.print_exc()
                task["failed"] = str(error)

    threads = [threading.Thread(target=work, args=(device,)) for device in range(len(pipes))]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    pipes.clear()
    free()


def paint(stories):
    """Paints one picture for every line, and the objects its diagrams and props need."""
    pictures, extras = [], []
    for n, story in enumerate(stories):
        if story.get("error"):
            continue
        for i, beat in enumerate(story["beats"]):
            seed = JOB["seed"] + n * 10000 + i * 10
            # The line's own scene comes first, so the shared setting does not swamp it.
            wanted = f"{beat['scene'][:170]}, {str(story.get('setting', ''))[:60]}"
            style = CLOSE_STYLE if beat.get("kind") == "insert" and not beat.get("narrated") else STYLE
            task = {"story": n, "line": i, "beat": beat, "prompt": f"{wanted}, {style}", "seed": seed,
                    "name": f"story{n}-beat{i}.jpg", "width": 768, "height": 1344}
            if TEMPLATE:
                # Template jobs paint each line from its own direction, at the bounded profile for this job.
                task.update(prompt=scene_prompt(story, beat), negative=scene_negative(beat), steps=PROFILE["steps"],
                            guidance=PROFILE["guidance"], width=PROFILE["width"], height=PROFILE["height"])
            pictures.append(task)
            # A growth chart is drawn from its figures and needs no pictures.
            for j, step in enumerate((beat.get("diagram") or {}).get("items", [])):
                if "scene" not in step:
                    continue
                extras.append({"target": step, "name": f"story{n}-beat{i}-item{j}.jpg", "seed": seed + j + 1,
                               "width": 768, "height": 768,
                               "prompt": f"{step['scene'][:150]}, flat cartoon illustration, one subject centred, "
                                         "plain background, bold outlines"})
            if beat.get("prop"):
                extras.append({"target": beat["prop"], "name": f"story{n}-beat{i}-prop.jpg", "seed": seed,
                               "width": 768, "height": 768,
                               "prompt": f"{beat['prop']['name']}, one single object, centred, isolated on a pure "
                                         "white background, flat cartoon sticker, bold outlines"})

    # Lines that share a description share one picture.
    first = {}
    for picture in pictures:
        first.setdefault(picture["prompt"], picture)
    paint_all(list(first.values()) + extras)
    # A picture that failed to paint gets one more try with another seed.
    failed = [task for task in [*first.values(), *extras] if "image" not in task]
    for task in failed:
        task["seed"] += 1
    paint_all(failed)
    clock(f"painted {len(first) + len(extras)} images")
    for picture in pictures:
        same = first[picture["prompt"]]
        if same is not picture and "image" in same:
            picture["image"], picture["seed"], picture["name"] = same["image"], same["seed"], same["name"]
    for extra in extras:
        if "image" in extra:
            extra["image"].save(extra["name"], quality=92)
            extra["target"]["image"] = extra["name"]
    for picture in pictures:
        story, beat = stories[picture["story"]], picture["beat"]
        if "image" not in picture:
            story["error"] = f"Painting failed for line {picture['line'] + 1}"
            continue
        picture["image"].save(picture["name"], quality=92)
        beat["image"], beat["seed"] = picture["name"], picture["seed"]
    if TEMPLATE:
        regenerate(stories, pictures)


def regenerate(stories, pictures):
    """Checks each picture technically; paints the failing ones once more with another seed and a plainer prompt."""
    for n, story in enumerate(stories):
        if story.get("error"):
            continue
        bad = check_pictures(story)
        if not bad:
            continue
        redo = []
        for i in bad:
            flags = story["imageChecks"]["details"][i]["flags"]
            source = next((p for p in pictures if p["story"] == n and p["line"] == i), None)
            if source:
                redo.append({**{k: v for k, v in source.items() if k not in ("image", "failed")},
                             "seed": source["seed"] + 7, "prompt": cleaner_prompt(source["prompt"], flags)})
        paint_all(redo)
        for task in redo:
            if "image" in task:
                task["image"].save(task["name"], quality=92)
                story["beats"][task["line"]]["seed"] = task["seed"]
        again = check_pictures(story)
        story["imageChecks"]["regenerated"] = [i + 1 for i in bad]
        story["imageChecks"]["stillFailing"] = [i + 1 for i in again]
        clock(f"image checks: {len(bad)} repainted once, {len(again)} still flagged")


def spoken_money(line):
    """A voice reads "$1,611" badly; "1,611 dollars" is read as it is meant."""
    return re.sub(r"\$\s?(\d[\d,]*(?:\.\d+)?)", r"\1 dollars", line)


def bundle(stories):
    """The scripts and every picture they use, in one file for the Topic Video window."""
    files = {}
    for story in stories:
        for beat in story.get("beats", []):
            beat["line"] = spoken_money(str(beat.get("line", "")))
        for beat in story.get("beats", []):
            for item in [beat, beat.get("prop") or {}, *(beat.get("diagram") or {}).get("items", [])]:
                name = item.get("image")
                if name and os.path.exists(name):
                    with open(name, "rb") as picture:
                        files[name] = base64.b64encode(picture.read()).decode("ascii")
    with open("topic-bundle.json", "w") as out:
        json.dump({"stories": stories, "files": files}, out)


stories = []
try:
    # Scripts the user has edited are painted as they are.
    fetching = None if JOB.get("scriptOnly") else fetch_painter()
    stories = JOB.get("stories") or write_stories()
    json.dump(stories, open("stories.json", "w"), indent=1)
    if not JOB.get("scriptOnly"):
        fetching.join()
        paint(stories)
finally:
    json.dump(stories, open("stories.json", "w"), indent=1)
    bundle(stories)
