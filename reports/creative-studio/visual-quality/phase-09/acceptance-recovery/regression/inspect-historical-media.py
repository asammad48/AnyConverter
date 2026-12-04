"""Check full browser exports against the restored editor timeline and archived masters."""
import hashlib
import json
import pathlib
import re
import subprocess
import sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/ac-recovery-production")
historical = pathlib.Path("reports/creative-studio/visual-quality/phase-07")
output = root / "decoded"
output.mkdir(exist_ok=True)


def run(program, *parameters):
    return subprocess.run([program, *map(str, parameters)], check=True, capture_output=True, text=True)


def ffmpeg(*parameters):
    return run("ffmpeg", "-v", "info", "-threads", "1", "-filter_threads", "1",
               "-filter_complex_threads", "1", *parameters)


def inspect(filename, plan):
    probe = json.loads(run("ffprobe", "-v", "error", "-threads", "1", "-count_frames",
                           "-show_streams", "-show_format", "-of", "json", filename).stdout)
    video = next(stream for stream in probe["streams"] if stream["codec_type"] == "video")
    audio = next((stream for stream in probe["streams"] if stream["codec_type"] == "audio"), None)
    expected_rate = plan["rate"][0] / plan["rate"][1]
    nominal_rate = video["avg_frame_rate"]
    numerator, denominator = map(int, nominal_rate.split("/"))
    audio_stats = None
    if audio:
        audio_stats = ffmpeg("-i", filename, "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-").stderr
        audio_stats = {key: float(value) for key, value in re.findall(
            r"(mean_volume|max_volume): ([-0-9.]+) dB", audio_stats)}
    return {
        "name": filename.name,
        "sha256": hashlib.file_digest(filename.open("rb"), "sha256").hexdigest(),
        "bytes": filename.stat().st_size,
        "dimensions": [video["width"], video["height"]],
        "frameCount": int(video["nb_read_frames"]),
        "frameRate": nominal_rate,
        "durationSeconds": float(probe["format"]["duration"]),
        "codec": video["codec_name"],
        "color": {key: video.get(key) for key in
                  ("pix_fmt", "color_range", "color_space", "color_transfer", "color_primaries")},
        "audio": ({"codec": audio["codec_name"], "channels": audio["channels"],
                   "sampleRate": audio["sample_rate"], "volumeDb": audio_stats} if audio else None),
        "videoDimensionsMatch": [video["width"], video["height"]] == plan["size"],
        "frameCountMatch": int(video["nb_read_frames"]) == plan["frames"],
        "frameRateMatch": denominator != 0 and numerator / denominator == expected_rate,
        "durationWithinOneFrame": abs(float(probe["format"]["duration"])
                                      - plan["frames"] / expected_rate) < 1 / expected_rate,
    }


def decode_frame(filename, target, frame, rate):
    # Decode the full timestamp-accurate timeline up to the requested native frame.
    ffmpeg("-y", "-i", filename, "-vf", f"select=eq(n\\,{frame})", "-frames:v", "1",
           "-threads", "1", target)
    assert target.is_file(), f"Frame {frame} missing in {filename}"


def ssim(left, right):
    result = ffmpeg("-i", left, "-i", right, "-lavfi",
                    "[0:v]format=yuv444p[a];[1:v]format=yuv444p[b];[a][b]ssim",
                    "-f", "null", "-")
    return float(re.search(r"All:(\d+(?:\.\d+)?)", result.stderr)[1])


def contact_sheet(filename, target, frames):
    selection = "+".join(f"eq(n\\,{frame})" for frame in sorted(set(frames)))
    filters = f"select={selection},scale=240:-2,tile=4x{(len(set(frames)) + 3) // 4}"
    ffmpeg("-y", "-i", filename, "-vf", filters, "-frames:v", "1", "-threads", "1", target)
    assert target.is_file(), f"Contact sheet missing for {filename}"


failed = False
for editor_path in sorted(root.glob("*-editor.json")):
    data = json.loads(editor_path.read_text())
    name = editor_path.name.removesuffix("-editor.json")
    plan, frame = data["plan"], data["frame"]
    base = root / f"{name}.webm"
    edited = root / f"{name}-edited.webm"
    original = historical / data["media"]
    original_frame = output / f"{name}-historical-f{frame}.png"
    base_frame = output / f"{name}-fresh-f{frame}.png"
    edit_frame = output / f"{name}-edited-f{frame}.png"
    ending = output / f"{name}-ending.png"
    report = {"fresh": inspect(base, plan), "edited": inspect(edited, plan)}
    if original.exists():
        report["historical"] = inspect(original, plan)
        decode_frame(original, original_frame, frame, plan["rate"])
    decode_frame(base, base_frame, frame, plan["rate"])
    decode_frame(edited, edit_frame, frame, plan["rate"])
    decode_frame(edited, ending, plan["frames"] - 1, plan["rate"])
    report["previewFrame"] = frame
    report["previewExportSsim"] = ssim(root / f"{name}-preview.png", base_frame)
    report["editedPreviewExportSsim"] = ssim(root / f"{name}-edited-preview.png", edit_frame)
    report["originalToRecoveredSsim"] = ssim(original_frame, base_frame) if original.exists() else None
    report["editChangedDecodedFrame"] = ssim(base_frame, edit_frame) < 1
    contact_sheet(edited, output / f"{name}-contact-sheet.png",
                  [0, frame, *[shot["start"] for shot in plan["shots"]], plan["frames"] - 1])
    for label in ("fresh", "edited"):
        if not all(report[label][field] for field in
                   ("videoDimensionsMatch", "frameCountMatch", "frameRateMatch", "durationWithinOneFrame")):
            failed = True
    (output / f"{name}-decode.json").write_text(json.dumps(report, indent=2) + "\n")
    print(name, report["fresh"]["frameCount"], report["previewExportSsim"],
          report["editedPreviewExportSsim"], report["editChangedDecodedFrame"], flush=True)
sys.exit(int(failed))
