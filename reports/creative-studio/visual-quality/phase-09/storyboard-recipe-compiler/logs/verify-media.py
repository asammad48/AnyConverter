"""Run with Python 3, Pillow, ffmpeg and ffprobe from this evidence directory."""
from pathlib import Path
import json
import subprocess
import sys
from PIL import Image, ImageChops, ImageDraw

root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
samples = [0, 140, 365, 590, 815, 1040, 1265, 1349]
reports = {}
for video in sorted((root / 'media').glob('*.webm')):
    probe = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-count_frames', '-show_streams',
        '-show_format', '-of', 'json', str(video)]))
    stream = next(s for s in probe['streams'] if s['codec_type'] == 'video')
    count = int(stream['nb_read_frames'])
    assert count == 1350, (video, count)
    assert stream['r_frame_rate'] == '30/1', video
    expected = {'portrait': (720,1280), 'square': (960,960)}.get(video.stem, (1280,720))
    assert (stream['width'], stream['height']) == expected, video
    temp = root / 'frames' / (video.stem + '-extract-%02d.png')
    selector = '+'.join(f'eq(n,{sample})' for sample in samples)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
                    '-threads', '2', '-i', str(video), '-filter_threads', '1',
                    '-vf', f"select='{selector}',scale=in_range=full:in_color_matrix=bt709,format=rgb24",
                    '-fps_mode', 'vfr', '-threads', '1', str(temp)], check=True)
    results = {}
    for i, sample in enumerate(samples, 1):
        frame = root / 'frames' / f'{video.stem}-f{sample}-decoded.png'
        Path(str(temp) % i).replace(frame)
        preview = root / 'frames' / f'{video.stem}-f{sample}-preview.png'
        if preview.exists():
            hist = ImageChops.difference(Image.open(frame).convert('RGB'), Image.open(preview).convert('RGB')).histogram()
            counts = [sum(hist[c*256+k] for c in range(3)) for k in range(256)]
            total = sum(counts)
            accum = 0
            for p95, hits in enumerate(counts):
                accum += hits
                if accum >= total * .95:
                    break
            mean = sum(k*v for k,v in enumerate(counts))/total
            results[sample] = dict(mean_rgb_error=round(mean,4), p95=p95, within_threshold=mean <= 3 and p95 <= 10)
    with Image.open(root / 'frames' / f'{video.stem}-f1349-decoded.png') as last:
        extrema = last.convert('RGB').getextrema()
    with Image.open(root / 'frames' / f'{video.stem}-f0-decoded.png') as first:
        opening = first.convert('RGB').getextrema()
    reports[video.name] = dict(frames=count, frame_rate=stream['r_frame_rate'],
                               width=stream['width'], height=stream['height'],
                               duration=probe['format'].get('duration'),
                               audio=[s['codec_name'] for s in probe['streams'] if s['codec_type']=='audio'],
                               first_rgb_extrema=opening, last_rgb_extrema=extrema, parity=results)
(root / 'logs' / 'media-verification.json').write_text(json.dumps(reports, indent=2)+'\n')


contact_sheets = root / 'contact-sheets'
contact_sheets.mkdir(exist_ok=True)
for video in sorted((root / 'media').glob('*.webm')):
    sheet = Image.new('RGB', (1280,540), '#121922')
    label = ImageDraw.Draw(sheet)
    for index, frame_number in enumerate(samples):
        with Image.open(root / 'frames' / f'{video.stem}-f{frame_number}-decoded.png') as frame:
            frame.thumbnail((314,240))
            x, y = (index % 4) * 320, (index // 4) * 270
            sheet.paste(frame, (x + (320-frame.width)//2, y))
            label.text((x+12,y+244), f'{frame_number/30:.2f}s / frame {frame_number}', fill='white')
    sheet.save(contact_sheets / f'{video.stem}.png')

if (root / 'media' / 'landscape-edited.webm').exists():
    comparison = {}
    for frame_number in samples:
        with Image.open(root / 'frames' / f'landscape-f{frame_number}-decoded.png') as original, \
                Image.open(root / 'frames' / f'landscape-edited-f{frame_number}-decoded.png') as edited:
            before, after = original.convert('RGB'), edited.convert('RGB')
            histogram = ImageChops.difference(before,after).histogram()
            comparison[frame_number] = round(sum((i%256)*n for i,n in enumerate(histogram))/sum(histogram),6)
            if frame_number == 365:
                pair = Image.new('RGB', (before.width*2,before.height))
                pair.paste(before)
                pair.paste(after,(before.width,0))
                pair.save(contact_sheets / 'landscape-edit-frame365.png')
    (root / 'logs' / 'offline-edit-comparison.json').write_text(json.dumps(comparison,indent=2)+'\n')

lines = []
for video in sorted((root / 'media').glob('*.webm')):
    audio = subprocess.run(['ffmpeg','-hide_banner','-i',str(video),'-map','0:a:0','-af','volumedetect',
                            '-vn','-f','null','-'], capture_output=True, text=True, check=True)
    lines.append(video.name)
    lines.extend(line.split('] ',1)[-1] for line in audio.stderr.splitlines()
                 if 'mean_volume' in line or 'max_volume' in line)
(root / 'logs' / 'audio-inspection.txt').write_text('\n'.join(lines)+'\n')
