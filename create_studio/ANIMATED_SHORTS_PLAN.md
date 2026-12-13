# Animated Shorts plan

Date: 2026-12-10. Status: Phase 1 built and exported, awaiting owner review (`output/animated-short-proof/`). Stage A (paste a script, choose the staging per line, preview and export, railway world only) is built and awaiting owner review (`output/animated-short-stage-a/`); it covers the script-and-editor part of Phase 5. Phases 2–4 and 6 are not started.

## Goal

The Creative Studio produces narrated vertical shorts (1080 × 1920, 30 fps, up to 60 s) with original flat cartoon characters acting inside stylised 3D worlds, from a script or a topic, without manual editing.

Visual references: `youtube.com/shorts/7xS87iActkU` and `youtube.com/shorts/aD73kaL_PtY`. Only published still frames were reviewed, so pacing and motion targets below are assumptions until someone watches both clips against the first proof.

The references set the style and quality level. Their characters, names and artwork are not copied.

## What the frames show

| Element | Observation | Our approach |
|---|---|---|
| Characters | Flat, thick-outlined, round white head, thin stick limbs, detailed hat and outfit, strong expression | Drawn in code, placed in the 3D scene as camera-facing layers |
| Worlds | Saturated 3D scenes with sky, soft shadows, textured ground, many props | Three.js scenes built from reusable kits |
| Effects | Glowing eyes, broken road debris, signs with lettering | Effects library |
| Captions | One or two words, bold white with dark outline, about 70% down the frame | New caption style timed to speech |
| Camera | Close-ups and wide shots, tilted and low angles | Scripted camera moves |

## Design

1. **Deterministic rendering.** Every frame is a function of the frame number and the story script, so preview, export and re-export match.
2. **Browser only.** Reuse the bundled Three.js (`assets/js/vendor/three.bundle.js`), Kokoro voice, procedural sound, and WebCodecs export. No new runtime dependency, server or paid service.
3. **Story script.** One JSON file describes the video and is validated against a schema. A writer model may fill it in, but can only choose from known worlds, characters, actions and effects. No generated code runs.

```json
{ "beats": [ {
  "line": "He sawed through the last rail.",
  "world": "railway",
  "camera": "push-in-low",
  "actors": [ { "id": "worker", "mark": "track-left", "action": "saw", "expression": "smug" } ],
  "effects": ["sparks"],
  "sound": "saw"
} ] }
```

4. **Missing items fail visibly.** If a script needs a world or prop that does not exist, the Studio says so and names the closest available one. It does not substitute silently.

New modules go in `assets/js/creative-studio/toon/`: `characters.js`, `rig.js`, `worlds.js`, `camera.js`, `effects.js`, `captions.js`, `story-schema.json`, `director.js`. Optional models go in `assets/creative-studio/asset-packs/toon/`.

## Phases

Each phase ends with a rendered video to look at. A phase is not complete until its output file is exported, decoded and checked.

| Phase | Build | Done when | Size |
|---|---|---|---|
| **1 · Proof clip** | One original character, three expressions, four actions, one railway world, two camera moves, voice-over, word captions | A 30 s export that you accept after viewing it beside the references. **Stop here if the look is not good enough.** | Medium |
| **2 · Characters** | Posable rig, 8 expressions, 12 actions, mouth movement with speech, 15 hats and outfits, several characters per shot | The same cast stays identical across a 60 s video | Medium |
| **3 · Worlds** | Railway, road, station, workshop, office, home, city street, desert; props, vehicles, signs; day, dusk and night | Each world renders from at least three angles without gaps or floating objects | Large |
| **4 · Cinematics** | Camera library, cuts, background blur, colour grade, shake, glow, dust and debris, sound effects, music | A 60 s video with a change every 2–4 s and no static shot over 4 s | Medium |
| **5 · Script to video** | Story script format, automatic choice of world, actors, action and camera per sentence, simple editor to swap any choice | Three unrelated pasted scripts export without manual edits | Medium |
| **6 · Topic to video** | A writer model produces the script and shot choices; a local batch runner turns a list of topics into video files, optionally on a Windows schedule | Five topics produce five valid files unattended, with a report of any that failed | Medium |

Sizes are relative. Time estimates would be guesses until Phase 1 is done.

## Checks in every phase

- Same script and seed give the same frames.
- Exports decode with the expected size, frame count and audio.
- Captions stay inside the safe area and match the spoken line.
- Characters stay in frame and do not cut through props.
- Render time is measured on the target PC.
- Automated checks do not replace your viewing of the video.

## Decisions for the owner

| Decision | Needed by |
|---|---|
| Allow downloading free public-domain (CC0) 3D model packs, hosted in the repo with their licence files | Phase 3. Phase 1 uses scenes built in code. |
| Which writer model and account to use for topic-to-script | Phase 6 |
| Channel subject and tone | Phase 6 |

Uploading to YouTube is not part of this plan.

## Risks

- **Backgrounds are the main quality gap.** The references resemble game-engine renders. Code-built scenes will look simpler; CC0 models narrow the gap but do not close it.
- **Limited vocabulary.** A story about something not yet built needs new pieces.
- **Factual errors.** A writer model can invent facts. Read each script before publishing.
- **Platform rules.** YouTube limits monetisation of mass-produced, repetitive content. Review its current policy before scheduling batches.
- **Language.** Voice-over is English only.
- **Render time.** Unknown on your PC until measured in Phase 1.
