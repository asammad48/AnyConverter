import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parent / 'evidence'
journey = json.loads((ROOT / 'journey.json').read_text())

def run(*args):
    return subprocess.check_output(args)

def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def inspect(file):
    probe = json.loads(run('ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', str(file)))
    video = next(stream for stream in probe['streams'] if stream['codec_type'] == 'video')
    audio = next((stream for stream in probe['streams'] if stream['codec_type'] == 'audio'), {})
    measurements = {
        'videoCodec': video['codec_name'], 'pixelFormat': video['pix_fmt'],
        'width': video['width'], 'height': video['height'], 'fps': video['r_frame_rate'],
        'framesRead': int(video['nb_read_frames']), 'containerSeconds': float(probe['format']['duration']),
        'audioCodec': audio.get('codec_name'), 'sampleRate': audio.get('sample_rate'),
        'channels': audio.get('channels'), 'bytes': file.stat().st_size, 'sha256': digest(file)
    }
    if audio:
        loud = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(file), '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                              capture_output=True, check=True, text=True).stderr
        measurements['loudness'] = json.loads(re.findall(r'\{[^{}]+\}', loud)[-1])
    return measurements

def parity(file, pairings):
    target = ROOT / file
    expression = '+'.join(f'eq(n\\,{frame})' for frame in pairings)
    width, height = Image.open(ROOT / next(iter(pairings.values()))).size
    pixels = run('ffmpeg', '-v', 'error', '-threads', '2', '-i', str(target),
                 '-vf', f'select={expression},scale=in_range=pc:in_color_matrix=bt709:out_range=pc', '-vsync', '0', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-')
    length = width * height * 3
    assert len(pixels) == length * len(pairings), file
    comparisons = []
    for index, (frame, preview) in enumerate(sorted(pairings.items())):
        actual = Image.frombytes('RGB', (width, height), pixels[index * length:(index + 1) * length])
        expected = Image.open(ROOT / preview).convert('RGB')
        diff = ImageStat.Stat(ImageChops.difference(expected, actual))
        mae = sum(diff.mean) / 3
        rmse = math.sqrt(sum(value ** 2 for value in diff.rms) / 3)
        assert mae < 6, (file, frame, mae)
        name = f'decoded-{preview}'
        if file in ('product-explainer.webm', 'product-explainer-reopened.webm'):
            actual.save(ROOT / name)
        comparisons.append({'file': file, 'frame': frame, 'preview': preview,
                            'averageAbsoluteRGBError': round(mae, 3), 'rgbPSNRdB': round(20 * math.log10(255 / rmse), 2)})
    return comparisons

def contact(name, cards, columns, width):
    thumb = (width, round(width * 9 / 16))
    margin, label = 12, 24
    rows = math.ceil(len(cards) / columns)
    sheet = Image.new('RGB', (columns * (thumb[0] + margin) + margin, rows * (thumb[1] + margin + label) + margin), '#172823')
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
    for index, (filename, text) in enumerate(cards):
        x = margin + index % columns * (thumb[0] + margin)
        y = margin + index // columns * (thumb[1] + margin + label)
        with Image.open(ROOT / filename) as frame:
            sheet.paste(frame.resize(thumb, Image.Resampling.LANCZOS).convert('RGB'), (x, y))
        draw.text((x, y + thumb[1] + 5), text, fill='#eef3e6', font=font)
    sheet.save(ROOT / name)

media = {file.name: inspect(file) for file in sorted(ROOT.glob('*.webm'))}
for filename, result in media.items():
    master = filename.startswith('product-explainer')
    assert result['framesRead'] == (1200 if master else 60), (filename, result)
    nominal = 40 if master else 2
    assert abs(result['containerSeconds'] - nominal) < .05, (filename, result)
    assert result['fps'] == '30/1'
    if master:
        assert result['audioCodec'] == 'opus' and result['loudness']['input_i'] != '-inf'

comparisons = parity('product-explainer.webm', {frame: f'master-{intent}.png' for intent, frame in journey['samples'].items()})
comparisons += parity('product-explainer-reopened.webm', {journey['samples']['statistic']: 'reopened-statistic-edit.png'})
for filename in media:
    if filename.startswith(('shot-', 'ratio-')):
        comparisons += parity(filename, {30: filename.replace('.webm','.png')})

contact('SHOT_STORYBOARD.png', [(f'decoded-master-{intent}.png', f'{start / 30:05.1f}s  {intent.title()}') for intent,start,_ in journey['master']['shots']], 4, 340)
contact('SHOT_LIBRARY.png', [(f'shot-{shot["id"]}.png', shot['id'].title()) for shot in journey['libshots']], 4, 285)
(ROOT / 'media-measurements.json').write_text(json.dumps({'media': media, 'parity': comparisons}, indent=2) + '\n')
print(f'{len(media)} playable exports, {len(comparisons)} preview/export samples; worst RGB MAE {max(row["averageAbsoluteRGBError"] for row in comparisons)}')
