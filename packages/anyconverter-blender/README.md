# AnyConverter Shot Plan for Blender

This optional local add-on has been exercised on Blender 4.3.2 on Cloud Linux. Install `anyconverter_shot_plan.py` through Blender Preferences using Install from Disk, then enable AnyConverter Shot Plan.

In Creative Studio, stage or open a storyboard, expand VisualRecipe JSON, and choose static framing or a slow camera push. Select **Review Blender shot plan** to inspect the shot order, timing, framing, captions, and optional prop. Select **Approve and download Blender shot plan** to save the reviewed plan. In Blender, choose File → Import → AnyConverter Shot Plan (.json). The importer validates the entire plan before creating a separate scene with editable text objects, a camera for each shot, and timeline markers. Inspect the scene, edit its cameras or text, and choose the render settings and output location in Blender.

The typography stage supports 30 fps, three Studio frame shapes at standard or high resolution, at most 24 shots and up to 60 seconds. It uses local text, hard cuts and built-in materials. Version 2 carries shot-local caption windows and an optional keyed camera push. The importer also accepts version 1 plans. Studio flags media references and fades before download. The importer also rejects unknown or duplicate fields, external assets, out-of-range durations and timing gaps. Import and render run locally. The browser and add-on exchange a JSON file without a background desktop connection.

The Studio Canvas compositions and Blender typography stage share shot order, timing, titles and captions. The Blender stage has its own layout. Browser diagrams, animations, audio, rigs and imported media do not transfer through this version.

Version 3 can add a static local GLB prop from Studio’s collected assets. Record the asset’s publishing rights, select it in the Blender export controls and download both the plan and the verified GLB. Put both files in the same folder. The importer checks the GLB’s SHA-256 digest and file bounds, uses a verified temporary copy and creates an editable prop group with keyed rotation and two editable lights. The source GLB remains unchanged. Static untextured props are supported. External resources, rig skins, imported animations and custom extensions are rejected.

Version 4 carries a prop pitch adjustment from −180° to 180°. Studio uses version 3 when the adjustment is zero. Existing plans continue to import with their original orientation.

Version 5 carries a named action from a local, untextured GLB. Import the GLB into the Studio gallery, record its publishing rights, and select it with its action in the Blender shot-plan panel. Download the approved plan and the verified GLB into the same folder. Blender enables the matching imported NLA tracks and holds their end pose. The tracks and keys remain editable. The action must have a unique name in the GLB.
