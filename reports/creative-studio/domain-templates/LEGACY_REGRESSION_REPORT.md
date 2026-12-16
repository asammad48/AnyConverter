# Legacy regression report

Run: `test_toon_short.js`, `test_toon_strings.js`, `test_kaggle_topic_proxy.js`, `test_voice_over.js`, and all Python unit tests. All pass. The first three were also run on the stashed baseline and passed there.

Specific guarantees tested: no template means unchanged prompts and style; legacy overlay diagrams (including 5-item flow) still pass `usable`; relay with no template yields a job with no `template` field.

Not run: real generation, Kokoro, WebGPU/CPU paths, WebM/MP4 export, recovery/tab/crash behaviour, saved projects, the other AnyConverter tools. I did not edit the files behind those, but I did not run them either.
