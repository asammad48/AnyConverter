"""Decode the Phase 08 correction masters into native stills and timed contact sheets."""

import json
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
solar_frames = [180, 440, 680, 920, 1160, 1450]

def run(*args):
    return subprocess.check_output(args, text=True, stderr=subprocess.PIPE)

def convert(source, destination, *args):
    destination.parent.mkdir(parents=True, exist_ok=True)
    run("ffmpeg", "-nostdin", "-v", "error", "-threads", "2", "-filter_threads", "1",
        "-y", "-i", str(source), *args, str(destination))

def decode(source, frames):
    native = root / "native" / source.stem
    native.mkdir(parents=True, exist_ok=True)
    condition = "+".join(f"eq(n\\,{frame})" for frame in frames)
    convert(source, native / "image-%02d.png", "-vf", f"select={condition}", "-fps_mode", "vfr")
    for index, frame in enumerate(frames, 1):
        (native / f"image-{index:02d}.png").rename(native / f"frame-{frame:04d}.png")

def collect(source, frames, interval, tile, count):
    metadata = json.loads(run("ffprobe", "-v", "error", "-count_packets", "-show_streams",
                              "-show_format", "-of", "json", str(source)))
    video = next(stream for stream in metadata["streams"] if stream["codec_type"] == "video")
    audio = next((stream for stream in metadata["streams"] if stream["codec_type"] == "audio"), None)
    video_frames = int(video["nb_read_packets"])
    decoded = int(run("ffprobe", "-v", "error", "-threads", "2", "-count_frames", "-select_streams", "v:0",
                      "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", str(source)).strip())
    if decoded != video_frames or source.stem.startswith("solar-") and decoded != 1500:
        raise RuntimeError(f"Unexpected frame count for {source}: {decoded}/{video_frames}")
    decode(source, frames)
    convert(source, root / "motion" / f"{source.stem}.jpg",
            "-vf", f"select=not(mod(n\\,{interval})),scale=256:-2,tile={tile}:padding=4:margin=4",
            "-fps_mode", "vfr", "-frames:v", str(count), "-q:v", "3")
    result = {"fps": video["r_frame_rate"], "codec": video["codec_name"], "audioCodec": audio and audio["codec_name"],
              "width": video["width"], "height": video["height"], "decodedFrames": decoded, "videoPackets": video_frames,
              "duration": float(metadata["format"]["duration"]), "nativeFrames": frames,
              "stripIntervalFrames": interval, "bytes": source.stat().st_size}
    if audio:
        flac = root / "audio" / f"{source.stem}.flac"
        convert(source, flac, "-map", "0:a:0", "-c:a", "flac")
        measured = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-i", str(flac),
                                   "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True, check=True)
        result["signal"] = {line.split("] ")[1].split(": ")[0]: line.split(": ")[-1]
                            for line in measured.stderr.splitlines() if "mean_volume:" in line or "max_volume:" in line}
    return result

results = {}
for folder in ("production", "generalisation", "suspense", "reopen"):
    for source in sorted((root / folder).glob("*.webm")):
        is_solar = source.stem.startswith("solar-")
        frames = solar_frames if is_solar else [24, 60, 92, 125, 155] if folder == "suspense" else [24, 60, 92, 125, 155] if source.stem in {'circulation', 'induction', 'network', 'warehouse', 'financial', 'assembly'} else [24, 96, 177, 197, 224, 239]
        interval, tile = (60, "5x5") if is_solar else (12, "5x4")
        results[str(source.relative_to(root))] = collect(source, frames, interval, tile, 1)
        print(source.name, results[str(source.relative_to(root))]["decodedFrames"], flush=True)

(root / "media-measurements.json").write_text(json.dumps(results, indent=2) + "\n")
