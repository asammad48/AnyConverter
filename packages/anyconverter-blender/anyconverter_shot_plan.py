"""Import a bounded, local AnyConverter typography-stage shot plan in Blender."""

bl_info = {
    "name": "AnyConverter Shot Plan",
    "blender": (4, 3, 0),
    "version": (1, 1, 0),
    "category": "Import-Export",
}

import json
import re
import textwrap
from pathlib import Path

import bpy
from bpy_extras.io_utils import ImportHelper

MAX_BYTES = 64 * 1024
FORMATS = {(1280, 720), (720, 1280), (960, 960)}
IDENTIFIER = re.compile(r"[a-z][a-z0-9-]{0,35}\Z")


def unique_fields(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate field: {key}")
        result[key] = value
    return result


def read_plan(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Shot plan exceeds 64 KiB.")
    plan = json.loads(raw, object_pairs_hook=unique_fields)
    keys = {"version", "template", "fps", "width", "height", "durationFrames", "shots"}
    if type(plan) is not dict or set(plan) != keys:
        raise ValueError("Unsupported shot plan fields.")
    for key in ("version", "fps", "width", "height", "durationFrames"):
        if type(plan[key]) is not int:
            raise ValueError(f"{key} must be an integer.")
    if plan["version"] not in (1, 2) or (plan["template"], plan["fps"]) != ("typography-stage", 30):
        raise ValueError("This version supports the 30 fps typography stage.")
    if (plan["width"], plan["height"]) not in FORMATS:
        raise ValueError("Unsupported frame size.")
    shots = plan["shots"]
    if type(shots) is not list or not 1 <= len(shots) <= 24:
        raise ValueError("Use 1 to 24 shots.")
    ids = set()
    frame = 0
    for shot in shots:
        fields = {"id", "startFrame", "durationFrames", "title", "caption", "framing", "assetIds"}
        if plan["version"] == 2:
            fields |= {"captionWindow", "cameraMove"}
        if type(shot) is not dict or set(shot) != fields:
            raise ValueError("Unsupported shot fields.")
        name = shot["id"]
        if type(name) is not str or not IDENTIFIER.fullmatch(name) or name in ids:
            raise ValueError("Use unique shot IDs.")
        ids.add(name)
        if shot["assetIds"] != []:
            raise ValueError(f"{name}: this template uses built-in typography and cannot load external assets.")
        if shot["framing"] not in ("wide", "medium"):
            raise ValueError(f"{name}: unsupported framing.")
        if type(shot["startFrame"]) is not int or shot["startFrame"] != frame:
            raise ValueError(f"{name}: only contiguous cuts are supported.")
        duration = shot["durationFrames"]
        if type(duration) is not int or not 30 <= duration <= 1800:
            raise ValueError(f"{name}: unsupported shot duration.")
        if plan["version"] == 2:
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
        headline = text_object(scene, name + "-title", shot["title"], 0.46 if portrait else 0.59,
                               0.45, 17 if portrait else 22, foreground)
        subhead = text_object(scene, name + "-caption", shot["caption"], 0.22 if portrait else 0.28,
                              -1.48, 34 if portrait else 48, accent)
        reveal(headline, start, stop)
        window = shot.get("captionWindow", {"startFrame": 0, "endFrame": shot["durationFrames"]})
        reveal(subhead, start + window["startFrame"], start + window["endFrame"])
        if scene.camera is None:
            scene.camera = camera
    scene.frame_set(1)
    return scene


class ANYCONVERTER_OT_import_shot_plan(bpy.types.Operator, ImportHelper):
    bl_idname = "import_scene.anyconverter_shot_plan"
    bl_label = "Import AnyConverter Shot Plan"
    bl_options = {"REGISTER", "UNDO"}
    filename_ext = ".json"
    filter_glob: bpy.props.StringProperty(default="*.json", options={"HIDDEN"})

    def execute(self, context):
        try:
            plan = read_plan(self.filepath)
        except (OSError, ValueError, RecursionError) as error:
            self.report({"ERROR"}, str(error))
            return {"CANCELLED"}
        context.window.scene = build_scene(plan)
        return {"FINISHED"}


def menu(self, _context):
    self.layout.operator(ANYCONVERTER_OT_import_shot_plan.bl_idname, text="AnyConverter Shot Plan (.json)")


def register():
    bpy.utils.register_class(ANYCONVERTER_OT_import_shot_plan)
    bpy.types.TOPBAR_MT_file_import.append(menu)


def unregister():
    bpy.types.TOPBAR_MT_file_import.remove(menu)
    bpy.utils.unregister_class(ANYCONVERTER_OT_import_shot_plan)


if __name__ == "__main__":
    register()
