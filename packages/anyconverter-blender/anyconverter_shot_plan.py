"""Import a bounded, local AnyConverter typography-stage shot plan in Blender."""

bl_info = {
    "name": "AnyConverter Shot Plan",
    "blender": (4, 3, 0),
    "version": (1, 4, 0),
    "category": "Import-Export",
}

import hashlib
import json
import math
import shutil
import struct
import tempfile
import re
import textwrap
from pathlib import Path

import bpy
from bpy_extras.io_utils import ExportHelper, ImportHelper
from mathutils import Matrix, Vector

MAX_BYTES = 64 * 1024
FORMATS = {(1280, 720), (720, 1280), (960, 960), (1920, 1080), (1080, 1920), (1080, 1080)}
LIGHTING = {"balanced": (620, 330), "soft": (420, 480), "dramatic": (850, 90)}
IDENTIFIER = re.compile(r"[a-z][a-z0-9-]{0,35}\Z")


def unique_fields(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate field: {key}")
        result[key] = value
    return result


def valid_action_name(action):
    return (type(action) is str and bool(action.strip()) and action.isprintable()
            and 1 <= len(action.encode("utf-8")) <= 48)


def read_plan(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Shot plan exceeds 64 KiB.")
    plan = json.loads(raw, object_pairs_hook=unique_fields)
    keys = {"version", "template", "fps", "width", "height", "durationFrames", "shots"}
    if type(plan) is dict and plan.get("version") in (3, 4, 5, 6, 7):
        keys.add("propAssetId")
        if plan.get("version") in (4, 5, 6, 7):
            keys.add("propPitch")
        if plan.get("version") in (5, 6, 7):
            keys.add("propAction")
    if type(plan) is not dict or set(plan) != keys:
        raise ValueError("Unsupported shot plan fields.")
    for key in ("version", "fps", "width", "height", "durationFrames"):
        if type(plan[key]) is not int:
            raise ValueError(f"{key} must be an integer.")
    version = plan["version"]
    template = "prop-stage" if version in (3, 4, 5, 6, 7) else "typography-stage"
    if version not in (1, 2, 3, 4, 5, 6, 7) or (plan["template"], plan["fps"]) != (template, 30):
        raise ValueError("Use a supported 30 fps stage.")
    if version in (3, 4, 5, 6, 7) and (type(plan["propAssetId"]) is not str or not re.fullmatch(r"sha256:[0-9a-f]{64}", plan["propAssetId"])):
        raise ValueError("Use a SHA-256 reference for the local GLB prop.")
    if version in (4, 5, 6, 7) and (type(plan["propPitch"]) is not int or not -180 <= plan["propPitch"] <= 180):
        raise ValueError("Prop pitch must be an integer from -180 to 180 degrees.")
    if version in (5, 7) or (version == 6 and plan["propAction"] != ""):
        action = plan["propAction"]
        if not valid_action_name(action):
            raise ValueError("Choose a named GLB action.")
    if (plan["width"], plan["height"]) not in FORMATS:
        raise ValueError("Unsupported frame size.")
    shots = plan["shots"]
    if type(shots) is not list or not 1 <= len(shots) <= 24:
        raise ValueError("Use 1 to 24 shots.")
    ids = set()
    frame = 0
    for shot in shots:
        fields = {"id", "startFrame", "durationFrames", "title", "caption", "framing", "assetIds"}
        if version >= 2:
            fields |= {"captionWindow", "cameraMove"}
        if version >= 6:
            fields |= {"lighting", "propVisible"}
        if version == 7:
            fields |= {"action", "actionMode"}
        if type(shot) is not dict or set(shot) != fields:
            raise ValueError("Unsupported shot fields.")
        name = shot["id"]
        if type(name) is not str or not IDENTIFIER.fullmatch(name) or name in ids:
            raise ValueError("Use unique shot IDs.")
        ids.add(name)
        if version >= 6 and (type(shot["lighting"]) is not str or shot["lighting"] not in LIGHTING or
                             type(shot["propVisible"]) is not bool):
            raise ValueError(f"{name}: unsupported prop or lighting cue.")
        if version == 7 and (not valid_action_name(shot["action"]) or
                             shot["actionMode"] not in ("play", "hold-start", "hold-end")):
            raise ValueError(f"{name}: unsupported shot action or pose.")
        if shot["assetIds"] != []:
            raise ValueError(f"{name}: this template uses built-in typography and cannot load external assets.")
        if shot["framing"] not in ("wide", "medium"):
            raise ValueError(f"{name}: unsupported framing.")
        if type(shot["startFrame"]) is not int or shot["startFrame"] != frame:
            raise ValueError(f"{name}: only contiguous cuts are supported.")
        duration = shot["durationFrames"]
        if type(duration) is not int or not 30 <= duration <= 1800:
            raise ValueError(f"{name}: unsupported shot duration.")
        if version >= 2:
            window = shot["captionWindow"]
            if type(window) is not dict or set(window) != {"startFrame", "endFrame"} or any(
                type(value) is not int for value in window.values()
            ) or not 0 <= window["startFrame"] < window["endFrame"] <= duration:
                raise ValueError(f"{name}: caption window falls outside the shot.")
            if shot["cameraMove"] not in ("static", "push"):
                raise ValueError(f"{name}: unsupported camera movement.")
        frame += duration
        for key, maximum in (("title", 120), ("caption", 144)):
            value = shot[key]
            if type(value) is not str or len(value) > maximum or not all(c.isprintable() for c in value):
                raise ValueError(f"{name}: unsupported {key} text.")
        if not shot["title"].strip():
            raise ValueError(f"{name}: title is required.")
    if frame != plan["durationFrames"] or frame > 1800:
        raise ValueError("The plan duration must match the shots and fit within 60 seconds.")
    return plan


def verified_prop(plan, recipe_path):
    asset_id = plan.get("propAssetId")
    if asset_id is None:
        return None
    digest = asset_id.removeprefix("sha256:")
    folder = Path(recipe_path).resolve().parent
    expected = folder / (digest + ".glb")
    source = expected.resolve(strict=True)
    if source != expected or not source.is_file():
        raise ValueError("Place the verified GLB beside the shot plan.")
    with source.open("rb") as stream:
        raw = stream.read(12 * 1024 * 1024 + 1)
    if len(raw) > 12 * 1024 * 1024 or hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError("The local GLB does not match the plan hash or size limit.")
    if len(raw) < 28:
        raise ValueError("Invalid binary glTF.")
    magic, version, count, json_length, chunk = struct.unpack_from("<4sIIII", raw)
    end = 20 + json_length
    if (magic, version, count, chunk) != (b"glTF", 2, len(raw), 0x4e4f534a) or end + 8 > len(raw):
        raise ValueError("Invalid binary glTF header.")
    binary_length, binary_type = struct.unpack_from("<II", raw, end)
    if binary_type != 0x004e4942 or end + 8 + binary_length != len(raw):
        raise ValueError("Use a self-contained binary glTF.")
    doc = json.loads(raw[20:end], object_pairs_hook=unique_fields)
    animated = bool(plan.get("propAction"))
    forbidden = ("images", "cameras") if animated else (
        "images", "animations", "skins", "extensionsUsed", "extensionsRequired", "cameras"
    )
    if type(doc) is not dict or any(doc.get(key) for key in forbidden):
        raise ValueError("Use a supported untextured GLB prop.")
    if animated:
        for key in ("extensionsUsed", "extensionsRequired"):
            extensions = doc.get(key, [])
            if type(extensions) is not list or any(name != "KHR_materials_unlit" for name in extensions):
                raise ValueError("Unsupported GLB extension.")
        animations = doc.get("animations")
        if type(animations) is not list or not 1 <= len(animations) <= 16:
            raise ValueError("Use a GLB with up to 16 embedded actions.")
        if any(type(item) is not dict or type(item.get("channels")) is not list or
               not 1 <= len(item["channels"]) <= 96 or type(item.get("samplers")) is not list or
               not 1 <= len(item["samplers"]) <= 96 for item in animations):
            raise ValueError("Unsupported GLB animation tracks.")
        actions = {plan["propAction"]}
        actions.update(shot["action"] for shot in plan["shots"] if "action" in shot)
        if any(sum(item.get("name") == action for item in animations) != 1 for action in actions):
            raise ValueError("Each selected action must exist exactly once in the GLB.")
        skins = doc.get("skins", [])
        if type(skins) is not list or len(skins) > 8 or any(
            type(item) is not dict or type(item.get("joints")) is not list or not 1 <= len(item["joints"]) <= 64
            for item in skins
        ):
            raise ValueError("Unsupported GLB skin joints.")
    nodes, meshes, accessors = (doc.get(key) for key in ("nodes", "meshes", "accessors"))
    if type(nodes) is not list or not 1 <= len(nodes) <= 240 or type(meshes) is not list or not 1 <= len(meshes) <= 200:
        raise ValueError("The prop exceeds scene limits.")
    if type(accessors) is not list or len(accessors) > 1800 or any(
        type(item) is not dict or type(item.get("count")) is not int or item["count"] < 0
        for item in accessors
    ) or sum(item["count"] for item in accessors) > 2_500_000:
        raise ValueError("The prop exceeds geometry limits.")
    remaining = [doc]
    while remaining:
        node = remaining.pop()
        if type(node) is dict:
            extension = node.get("extensions")
            allowed_extension = animated and extension == {"KHR_materials_unlit": {}}
            if {"uri", "sparse"} & node.keys() or ("extensions" in node and not allowed_extension):
                raise ValueError("External resources and extended geometry are unsupported.")
            remaining.extend(node.values())
        elif type(node) is list:
            remaining.extend(node)
    return raw


def reveal(obj, first, after):
    for frame, hidden in ((0, True), (first, False), (after, True)):
        obj.hide_render = hidden
        obj.hide_viewport = hidden
        obj.keyframe_insert(data_path="hide_render", frame=frame)
        obj.keyframe_insert(data_path="hide_viewport", frame=frame)


def text_object(scene, name, value, size, y, wrap, material):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = "\n".join(textwrap.wrap(value, width=wrap))
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.size = size
    curve.materials.append(material)
    obj = bpy.data.objects.new(name, curve)
    obj.location.y = y
    scene.collection.objects.link(obj)
    return obj


def emission(name, color):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    tint = nodes.new("ShaderNodeEmission")
    tint.inputs["Color"].default_value = (*color, 1)
    surface = nodes.new("ShaderNodeOutputMaterial")
    material.node_tree.links.new(tint.outputs[0], surface.inputs["Surface"])
    return material


def build_scene(plan):
    """Build a separate editable scene after the entire plan is validated."""
    scene = bpy.data.scenes.new("AnyConverter Shot Plan")
    scene.render.resolution_x = plan["width"]
    scene.render.resolution_y = plan["height"]
    scene.render.resolution_percentage = 100
    scene.render.fps = 30
    scene.frame_start = 1
    scene.frame_end = plan["durationFrames"]
    scene.world = bpy.data.worlds.new("AnyConverter Slate")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.018, 0.027, 0.055, 1)
    scene.view_settings.view_transform = "Standard"
    foreground = emission("AnyConverter Headline", (0.93, 0.96, 1.0))
    accent = emission("AnyConverter Caption", (0.45, 0.78, 0.91))
    portrait = plan["height"] > plan["width"]
    for shot in plan["shots"]:
        start = shot["startFrame"] + 1
        stop = start + shot["durationFrames"]
        name = shot["id"]
        camera_data = bpy.data.cameras.new(name)
        camera_data.type = "ORTHO"
        camera_data.ortho_scale = 10 if shot["framing"] == "wide" else 9
        camera = bpy.data.objects.new(name + "-camera", camera_data)
        camera.location.z = 10
        scene.collection.objects.link(camera)
        if shot.get("cameraMove") == "push":
            camera_data.keyframe_insert(data_path="ortho_scale", frame=start)
            camera_data.ortho_scale *= 0.9
            camera_data.keyframe_insert(data_path="ortho_scale", frame=stop - 1)
        marker = scene.timeline_markers.new(name, frame=start)
        marker.camera = camera
        prop_stage = plan.get("propAssetId") is not None
        half_height = camera_data.ortho_scale * min(1, plan["height"]/plan["width"]) / 2
        headline = text_object(scene, name + "-title", shot["title"], 0.36 if prop_stage else 0.46 if portrait else 0.59,
                               half_height*.74 if prop_stage else 0.45, 17 if portrait else 22, foreground)
        subhead = text_object(scene, name + "-caption", shot["caption"], 0.22 if portrait else 0.28,
                              -half_height*.76 if prop_stage else -1.48, 34 if portrait else 48, accent)
        reveal(headline, start, stop)
        window = shot.get("captionWindow", {"startFrame": 0, "endFrame": shot["durationFrames"]})
        reveal(subhead, start + window["startFrame"], start + window["endFrame"])
        if scene.camera is None:
            scene.camera = camera
    scene["anyconverter_shot_layout"] = json.dumps({
        "fps": plan["fps"], "width": plan["width"], "height": plan["height"],
        "durationFrames": plan["durationFrames"],
        "shots": [{key: shot[key] for key in ("id", "startFrame", "durationFrames")} for shot in plan["shots"]],
    })
    scene.frame_set(1)
    return scene


def schedule_prop_actions(imported, shots):
    mapped = set()
    for obj in imported:
        animation = obj.animation_data
        if animation is None:
            continue
        sources = {track.name: tuple(track.strips) for track in animation.nla_tracks}
        animation.action = None
        for track in animation.nla_tracks:
            track.mute = True
        for shot in shots:
            for source in sources.get(shot["action"], ()):
                mapped.add(shot["action"])
                track = animation.nla_tracks.new()
                track.name = shot["id"]
                start = shot["startFrame"] + 1
                end = start + shot["durationFrames"] - 1
                strip = track.strips.new(shot["action"], start, source.action)
                if hasattr(source, "action_slot"):
                    strip.action_slot = source.action_slot
                strip.action_frame_start = source.action_frame_start
                strip.action_frame_end = source.action_frame_end
                strip.frame_end = end
                strip.extrapolation = "NOTHING"
                strip.use_animated_time = True
                first, last = source.action_frame_start, source.action_frame_end
                mode = shot["actionMode"]
                for frame, value in ((start, last if mode == "hold-end" else first),
                                     (end, first if mode == "hold-start" else last)):
                    strip.strip_time = value
                    strip.keyframe_insert(data_path="strip_time", frame=frame)
                for curve in strip.fcurves:
                    for key in curve.keyframe_points:
                        key.interpolation = "LINEAR"
    if mapped != {shot["action"] for shot in shots}:
        raise ValueError("Blender could not map one or more shot actions.")


def stage_prop(scene, raw, duration, pitch=0, action=None, cues=()):
    existing = set(scene.objects)
    with tempfile.TemporaryDirectory(prefix="anyconverter-prop-") as folder:
        path = Path(folder) / "verified-stage.glb"
        path.write_bytes(raw)
        if bpy.ops.import_scene.gltf(filepath=str(path)) != {"FINISHED"}:
            raise ValueError("Blender could not import the verified GLB.")
    imported = [obj for obj in scene.objects if obj not in existing]
    if cues and "action" in cues[0]:
        schedule_prop_actions(imported, cues)
        scene.frame_set(1)
    elif action is not None:
        found = False
        for obj in imported:
            animation = obj.animation_data
            if animation is None:
                continue
            animation.action = None
            for track in animation.nla_tracks:
                track.mute = track.name != action
                if not track.mute:
                    found = True
                    for strip in track.strips:
                        strip.extrapolation = "HOLD"
        if not found:
            raise ValueError("Blender could not map the selected action.")
        scene.frame_set(1)
    points = [obj.matrix_world @ Vector(corner) for obj in imported if obj.type == "MESH" for corner in obj.bound_box]
    if not points or not all(math.isfinite(value) for point in points for value in point):
        raise ValueError("The prop has no usable mesh geometry.")
    low = Vector(min(point[axis] for point in points) for axis in range(3))
    high = Vector(max(point[axis] for point in points) for axis in range(3))
    extent = max(high-low)
    if extent <= 0:
        raise ValueError("The prop bounds are empty.")
    parent = bpy.data.objects.new("Verified GLB prop", None)
    scene.collection.objects.link(parent)
    imported_set = set(imported)
    for obj in imported:
        if obj.parent not in imported_set:
            matrix = obj.matrix_world.copy()
            obj.parent = parent
            obj.matrix_world = matrix
    parent.matrix_world = (Matrix.Translation((0, -.12, 0)) @ Matrix.Rotation(math.radians(pitch - 90),4,"X")
                           @ Matrix.Scale(2.9/extent,4) @ Matrix.Translation(-(high+low)/2))
    if action is None:
        parent.keyframe_insert(data_path="rotation_euler", frame=1)
        parent.rotation_euler.y += .38
        parent.keyframe_insert(data_path="rotation_euler", frame=duration)
    for shot in cues:
        for obj in imported:
            if obj.type == "MESH":
                obj.hide_render = obj.hide_viewport = not shot["propVisible"]
                obj.keyframe_insert(data_path="hide_render", frame=shot["startFrame"] + 1)
                obj.keyframe_insert(data_path="hide_viewport", frame=shot["startFrame"] + 1)
    for index, (name, position, color) in enumerate([
        ("Warm key", (-3, 3, 6), (1, .82, .61)), ("Cool fill", (3, 1, 5), (.52, .78, 1))
    ]):
        light = bpy.data.lights.new(name, "AREA")
        light.energy = LIGHTING["balanced"][index]
        for shot in cues:
            start = shot["startFrame"] + 1
            light.energy = LIGHTING[shot["lighting"]][index]
            light.keyframe_insert(data_path="energy", frame=start)
            light.keyframe_insert(data_path="energy", frame=start + shot["durationFrames"] - 1)
        light.color = color
        light.shape = "DISK"
        light.size = 4
        lamp = bpy.data.objects.new(name,light)
        scene.collection.objects.link(lamp)
        lamp.location = position
        lamp.rotation_euler = (-lamp.location).to_track_quat("-Z","Y").to_euler()
    scene.frame_set(1)


class ANYCONVERTER_OT_import_shot_plan(bpy.types.Operator, ImportHelper):
    bl_idname = "import_scene.anyconverter_shot_plan"
    bl_label = "Import AnyConverter Shot Plan"
    bl_options = {"REGISTER", "UNDO"}
    filename_ext = ".json"
    filter_glob: bpy.props.StringProperty(default="*.json", options={"HIDDEN"})

    def execute(self, context):
        try:
            plan = read_plan(self.filepath)
            prop = verified_prop(plan,self.filepath)
        except (OSError, ValueError, RecursionError) as error:
            self.report({"ERROR"}, str(error))
            return {"CANCELLED"}
        previous = context.window.scene
        scene = build_scene(plan)
        context.window.scene = scene
        if prop is not None:
            try:
                stage_prop(scene, prop, plan["durationFrames"], plan.get("propPitch", 0),
                           plan.get("propAction") or None, plan["shots"] if plan["version"] >= 6 else ())
            except (OSError, ValueError, RuntimeError) as error:
                context.window.scene = previous
                bpy.data.scenes.remove(scene)
                self.report({"ERROR"},str(error))
                return {"CANCELLED"}
        return {"FINISHED"}


def render_shot_bundle(scene, parent):
    layout = json.loads(scene.get("anyconverter_shot_layout", "{}"))
    shots = layout.get("shots", [])
    if not 1 <= len(shots) <= 24 or scene.render.fps != 30 or scene.render.fps_base != 1 or scene.frame_step != 1:
        raise ValueError("Select an imported AnyConverter scene at 30 fps with a one-frame step.")
    expected = 0
    ids = set()
    for shot in shots:
        name = shot["id"]
        duration = shot["durationFrames"]
        marker = scene.timeline_markers.get(name)
        if (not IDENTIFIER.fullmatch(name) or name in ids or shot["startFrame"] != expected or
                type(duration) is not int or not 30 <= duration <= 1800 or
                not marker or marker.frame != expected+1 or not marker.camera):
            raise ValueError("The scene markers no longer match the imported shot layout.")
        ids.add(name)
        expected += duration
    if expected != layout["durationFrames"] or expected > 1800:
        raise ValueError("The imported shot layout exceeds its render limit.")
    camera_markers = {marker.name for marker in scene.timeline_markers if marker.camera}
    if camera_markers != ids:
        raise ValueError("Remove additional camera cuts or import an updated plan.")

    render = scene.render
    dimensions = (render.resolution_x, render.resolution_y)
    if dimensions not in FORMATS or dimensions != (layout["width"], layout["height"]):
        raise ValueError("Restore the imported canvas dimensions before rendering.")
    original_range = scene.frame_start, scene.frame_end
    original_frame, original_camera = scene.frame_current, scene.camera
    original_output = render.filepath, render.use_file_extension, render.image_settings.file_format
    original_codecs = render.ffmpeg.format, render.ffmpeg.codec, render.ffmpeg.audio_codec
    folder = Path(tempfile.mkdtemp(prefix="anyconverter-render-", dir=parent))
    clips = []
    try:
        render.image_settings.file_format = "FFMPEG"
        render.ffmpeg.format = "MPEG4"
        render.ffmpeg.codec = "H264"
        render.ffmpeg.audio_codec = "NONE"
        render.use_file_extension = True
        for shot in shots:
            name = shot["id"]
            first = shot["startFrame"]+1
            last = first+shot["durationFrames"]-1
            scene.frame_end = last
            scene.frame_start = first
            scene.frame_set(first)
            render.filepath = str(folder / (name+"-"))
            if bpy.ops.render.render(animation=True, scene=scene.name) != {"FINISHED"}:
                raise RuntimeError("The shot render was interrupted.")
            outputs = list(folder.glob(name+"-*.mp4"))
            if len(outputs) != 1 or not 0 < outputs[0].stat().st_size <= 48*1024*1024:
                raise ValueError("The shot did not produce a single Studio-compatible MP4 under 48 MiB.")
            clip = folder / (name+".mp4")
            outputs[0].rename(clip)
            with clip.open("rb") as source:
                digest = hashlib.file_digest(source, "sha256").hexdigest()
            clips.append({**shot, "file": clip.name, "sha256": digest, "bytes": clip.stat().st_size})
        if sum(clip["bytes"] for clip in clips) > 64*1024*1024:
            raise ValueError("The rendered bundle exceeds Studio's 64 MiB import limit.")
        manifest = {**layout, "manifestVersion": 1, "shots": clips}
        path = folder / "anyconverter-render-manifest.json"
        path.write_text(json.dumps(manifest, indent=2)+"\n", encoding="utf-8")
        return path
    except BaseException:
        shutil.rmtree(folder)
        raise
    finally:
        scene.frame_end = original_range[1]
        scene.frame_start = original_range[0]
        scene.frame_set(original_frame)
        scene.camera = original_camera
        render.filepath, render.use_file_extension = original_output[:2]
        render.ffmpeg.format, render.ffmpeg.codec, render.ffmpeg.audio_codec = original_codecs
        render.image_settings.file_format = original_output[2]


class ANYCONVERTER_OT_render_shot_bundle(bpy.types.Operator, ExportHelper):
    bl_idname = "export_scene.anyconverter_render_shots"
    bl_label = "Render AnyConverter Shot Bundle"
    filename_ext = ""
    use_filter_folder: bpy.props.BoolProperty(default=True, options={"HIDDEN"})

    @classmethod
    def poll(cls, context):
        return bool(context.scene and context.scene.get("anyconverter_shot_layout"))

    def execute(self, context):
        chosen = Path(self.filepath)
        folder = chosen if chosen.is_dir() else chosen.parent
        try:
            manifest = render_shot_bundle(context.scene, folder)
        except (OSError, ValueError, TypeError, KeyError, RuntimeError) as error:
            self.report({"ERROR"}, str(error))
            return {"CANCELLED"}
        self.report({"INFO"}, f"Shot bundle saved in {manifest.parent}")
        return {"FINISHED"}


def render_menu(self, _context):
    self.layout.operator(ANYCONVERTER_OT_render_shot_bundle.bl_idname)


def menu(self, _context):
    self.layout.operator(ANYCONVERTER_OT_import_shot_plan.bl_idname, text="AnyConverter Shot Plan (.json)")


def register():
    bpy.utils.register_class(ANYCONVERTER_OT_import_shot_plan)
    bpy.types.TOPBAR_MT_file_import.append(menu)
    bpy.utils.register_class(ANYCONVERTER_OT_render_shot_bundle)
    bpy.types.TOPBAR_MT_file_export.append(render_menu)


def unregister():
    bpy.types.TOPBAR_MT_file_export.remove(render_menu)
    bpy.utils.unregister_class(ANYCONVERTER_OT_render_shot_bundle)
    bpy.types.TOPBAR_MT_file_import.remove(menu)
    bpy.utils.unregister_class(ANYCONVERTER_OT_import_shot_plan)


if __name__ == "__main__":
    register()
