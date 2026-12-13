# Runs on a Kaggle GPU, started by scripts/toon-shorts.js.
# Writes a script for each topic with an open language model, then paints one
# background per line with SDXL. Output: stories.json and the pictures.
# The runner puts the job in as a quoted JSON string, so user text can never become code.
import base64, gc, json, os, queue, re, subprocess, sys, threading, time, traceback
import urllib.error, urllib.parse, urllib.request

import torch

JOB = json.loads(__JOB__)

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
STYLE = ("flat cartoon illustration, vivid colours, clean bold shapes, soft shading, "
         "storybook background art, wide open empty foreground, highly detailed background, historically accurate")
CLOSE_STYLE = ("flat cartoon illustration, extreme close-up, macro view, one clear subject filling the frame, "
               "vivid colours, bold outlines, highly detailed")
AVOID = ("people, person, human, face, character, crowd, text, letters, words, numbers, "
         "watermark, signature, logo, photograph, blurry, frame, border")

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


def numbers(text):
    """(value, is a percentage) for every number written in digits."""
    return {(float(m[1].replace(",", "")), bool(m[2])) for m in NUMBER.finditer(str(text))}


def odd_figures(line):
    """Numbers in a line that the author did not give. With the author's own text, any
    percentage, decimal or number from 10 up must be one of theirs (rounding is allowed).
    With only a figures box, large numbers must be. Numbers written as words are not seen."""
    given = "\n".join(str(JOB.get(key) or "") for key in ("facts", "text")).strip()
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
    lines.append(f"Conclusion: {logic['conclusion']}")
    return "\n".join(lines)


def logic_ok(logic):
    try:
        return (isinstance(logic["summary"], str) and len(logic["points"]) >= 4
                and all(isinstance(p["claim"], str) and isinstance(p["because"], str) for p in logic["points"])
                and len(logic["example"]["steps"]) >= 2 and all(isinstance(s, str) for s in logic["example"]["steps"])
                and isinstance(logic["example"]["setup"], str) and isinstance(logic["example"]["result"], str)
                and isinstance(logic["conclusion"], str) and isinstance(logic.get("mistakes", []), list))
    except (KeyError, TypeError):
        return False


def reason(tokenizer, model, topic, source, seed):
    """Works out what is true and in what order to tell it, then checks the steps, before any story is written."""
    facts = f"Checked figures, use exactly these and no other large numbers:\n{JOB['facts']}\n\n" if JOB.get("facts") else ""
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
        except (ValueError, KeyError, TypeError):
            pass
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


def direct_story(tokenizer, model, story, seed):
    """Chooses which lines get a close-up insert, a diagram or an object to pick up, and the sound of the place."""
    beats = story["beats"]
    lines = "\n".join(f"{i}. {beat['line']}" for i, beat in enumerate(beats, 1))
    inserts, diagrams, props = max(1, len(beats) // 5), max(1, len(beats) // 12), max(1, len(beats) // 14)
    chat = [{"role": "user", "content": f"""You are the director of a cartoon explainer video. Lines:
{lines}

Reply with JSON only:
{{"ambience": one of {AMBIENCES},
 "inserts": [{{"line": number, "scene": "extreme close-up picture of the exact thing the line describes"}}],
 "diagrams": [{{"line": number, "type": one of {DIAGRAMS}, "title": "2 to 4 words",
               "items": [{{"label": "1 to 3 words", "scene": "one simple object that stands for this step"}}]}}],
 "props": [{{"line": number, "object": "one small object a person can hold, named in the line"}}]}}
Rules:
- At most {inserts} inserts: lines about something small or a detail worth looking at closely.
- At most {diagrams} diagrams, each with 2 to 4 items: "flow" for steps in order, "cycle" only when the
  last step leads back to the first, "compare" for two things side by side. Only for lines that really describe that.
- At most {props} props. Leave a list empty if nothing fits. Never use the same line twice."""}]
    try:
        plan = parse(reply_to(tokenizer, model, chat, seed, 0))
        apply_direction(story, plan, inserts, diagrams, props)
    except (ValueError, KeyError, TypeError, AttributeError):
        traceback.print_exc()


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
        if JOB.get("facts"):
            source = f"Checked figures, quote them exactly:\n{JOB['facts']}\n\n{source[:6800]}"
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
                direct_story(tokenizer, model, story, JOB["seed"])
                if JOB.get("chart"):
                    apply_chart(story, JOB["chart"])
                warnings += figure_warnings(story)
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
            direct_story(tokenizer, model, best[1], JOB["seed"])
            warnings += figure_warnings(best[1])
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
                    prompt=task["prompt"], negative_prompt=AVOID, width=task["width"], height=task["height"],
                    num_inference_steps=STEPS, guidance_scale=6.5,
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
            style = CLOSE_STYLE if beat.get("kind") == "insert" else STYLE
            pictures.append({"story": n, "line": i, "beat": beat, "prompt": f"{wanted}, {style}", "seed": seed,
                             "name": f"story{n}-beat{i}.jpg", "width": 768, "height": 1344})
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
