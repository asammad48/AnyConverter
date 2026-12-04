"""Decode newly exported Phase 08 films and collect frame-accurate evidence."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def run(*args):
    return subprocess.check_output(args, text=True)


def extract(film, target, filters, count=1):
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-threads', '1', '-filter_threads', '1',
        '-i', str(film), '-vf', filters, '-fps_mode', 'passthrough', '-frames:v',
        str(count), '-threads', '1', str(target)
    ], check=True)


parser = argparse.ArgumentParser()
parser.add_argument('evidence', type=Path)
parser.add_argument('films', nargs='+', type=Path)
args = parser.parse_args()
root = args.evidence
frames = root / 'decoded-frames/phase-08'
sheets = root / 'contact-sheets/phase-08'
audio = root / 'audio/phase-08'
for folder in (frames, sheets, audio):
    folder.mkdir(parents=True, exist_ok=True)

results = []
for film in args.films:
    probe = json.loads(run(
        'ffprobe', '-v', 'error', '-threads', '1', '-count_frames',
        '-show_streams', '-show_format', '-of', 'json', str(film)
    ))
    video = next(stream for stream in probe['streams'] if stream['codec_type'] == 'video')
    samples = next((stream for stream in probe['streams'] if stream['codec_type'] == 'audio'), None)
    frame_count = int(video['nb_read_frames'])
    first_party_solar = film.stem in {'solar-16x9', 'solar-9x16', 'solar-1x1'}
    if first_party_solar:
        assert frame_count == 1500, film
        assert abs(float(probe['format']['duration']) - 50) <= 1/30, film
        assert samples and samples['codec_name'] == 'opus', film
    assert video['avg_frame_rate'] == '30/1', film
    if film.stem == 'last-light':
        assert frame_count == 180, film
        assert samples and samples['codec_name'] == 'opus', film

    key_frames = [0, frame_count // 2, frame_count - 1]
    if first_party_solar:
        key_frames = [0, 209, 210, 479, 480, 719, 720, 959, 960, 1199, 1200, 1380, 1499]
    if film.stem == 'last-light':
        key_frames = [0, 83, 111, 112, 127, 152, 179]
    selection = '+'.join(f'eq(n\\,{index})' for index in key_frames)
    extract(film, sheets / f'{film.stem}.png',
            f'select={selection},scale=240:-2,tile=4x{(len(key_frames) + 3) // 4}')
    for index in sorted({key_frames[-2], key_frames[-1]}):
        extract(film, frames / f'{film.stem}-f{index}.png', f'select=eq(n\\,{index})')
    if samples and (first_party_solar or film.stem == 'last-light'):
        subprocess.run([
            'ffmpeg', '-v', 'error', '-y', '-threads', '1', '-i', str(film),
            '-map', '0:a:0', '-c:a', 'copy', str(audio / f'{film.stem}.opus')
        ], check=True)
    with film.open('rb') as source:
        digest = hashlib.file_digest(source, 'sha256').hexdigest()
    results.append({
        'file': film.name, 'sha256': digest, 'frames': frame_count,
        'reviewFrames': key_frames, 'seconds': float(probe['format']['duration']),
        'width': video['width'], 'height': video['height'], 'fps': video['avg_frame_rate'],
        'videoCodec': video['codec_name'], 'colourRange': video.get('color_range'),
        'colourSpace': video.get('color_space'), 'audioCodec': samples and samples['codec_name'],
        'audioSampleRate': samples and samples['sample_rate']
    })

(root / 'regression/phase08-decoded-media.json').write_text(json.dumps(results, indent=2) + '\n')
