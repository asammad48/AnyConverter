# Architecture review

The brief and JSON paths converge on `StudioVisualRecipe.validate` and `compile`. Compilation produces ordinary editable shots and native payloads, which the existing Creative Director, transition scheduler and export adapter consume. Native archives keep provenance and the original recipe alongside the editable project. Existing local asset storage and archive embedding remain the resource path. Offline recovery was exercised after the studio shell was loaded. No backend, provider key or paid service is required.

The storyboard creates canonical thumbnails one at a time and closes temporary resources. The project remains unchanged until explicit Apply. Applying replaces the timeline and supports restoring the preceding timeline in the current session. The reverse conversion covers supported native shots; mixed or advanced native timelines can require native editing. Dedicated audio asset exchange and arbitrary keyframe interchange have no verification here.
