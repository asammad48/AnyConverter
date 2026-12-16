# Defect register

| ID | Severity | Finding | Resolution |
| --- | --- | --- | --- |
| P8-01 | Major functional | Landscape/square diagram stage initially constrained symbols to a narrow fitted box | Corrected direction-aware stage aspect; regenerated all affected films |
| P8-02 | Major functional | Vertical nodes inherited horizontal height and collided | Direction-aware node sizing; sampled collision audit now reports zero warnings |
| P8-03 | Major functional | Five-node comparison alternated graph levels and crossed sequential relationships | Deterministic sequential comparison levels; zero sampled collisions |
| P8-04 | Verification | FFmpeg default decode produced false RGB failures | Applied pre-existing full-range BT.709 procedure; 18/18 pass without threshold change |
| P8-05 | Environment blocker | WebKit cannot launch on this managed host due missing shared libraries | Open; exact blocker reported, no WebKit success claimed |
| P8-06 | Subjective verification | Independent audiovisual creative review not yet performed | Open; implementation makes no independent acceptance claim |

No unresolved critical, major functional or major architectural defect is known in the implemented source. WebKit and independent subjective review remain verification limitations.
