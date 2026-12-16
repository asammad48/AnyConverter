"""Independently decode the published media with FFmpeg and Pillow."""
import array
import json
import math
from pathlib import Path
import subprocess
from PIL import Image, ImageChops

root = Path(__file__).resolve().parent.parent
samples = [140,365,590,815,1040,1265]
result = {'media': {}, 'regeneration': {}, 'offline': {}, 'audio': {}}

def difference(first, second):
    with Image.open(first) as image1, Image.open(second) as image2:
        histogram = ImageChops.difference(image1.convert('RGB'), image2.convert('RGB')).histogram()
    counts = [sum(histogram[256*c+i] for c in range(3)) for i in range(256)]
    total = sum(counts)
    cumulative = 0
    for percentile, count in enumerate(counts):
        cumulative += count
        if cumulative >= total*.95:
            break
    mean = sum(i*n for i,n in enumerate(counts)) / total
    return dict(mean=round(mean,6),p95=percentile,passTolerance=mean<=3 and percentile<=10)

def decode(stem, frame):
    return root/'frames'/f'{stem}-f{frame}-decoded.png'

for film in sorted((root/'films').glob('*.webm')):
    stem=film.stem
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-show_format','-of','json',str(film)]))
    video=next(s for s in info['streams'] if s['codec_type']=='video')
    audio=next((s for s in info['streams'] if s['codec_type']=='audio'),None)
    expected=180 if stem in ['firefox','webkit'] else 1350
    assert int(video['nb_read_frames'])==expected
    assert video['r_frame_rate']=='30/1' and abs(float(info['format']['duration'])-expected/30)<.001
    selected=[90] if expected==180 else samples
    selector='+'.join(f'eq(n,{frame})' for frame in selected)
    color_range = "limited" if video.get("color_range") == "tv" else "full"
    pattern=root/'frames'/f'{stem}-temporary-%02d.png'
    subprocess.run(['ffmpeg','-v','error','-y','-threads','2','-i',str(film),'-filter_threads','1',
                    '-vf',f"select='{selector}',scale=in_range={color_range}:in_color_matrix=bt709,format=rgb24",
                    '-fps_mode','vfr','-threads','1',str(pattern)],check=True)
    parity={}
    for index,frame in enumerate(selected,1):
        decoded=decode(stem,frame)
        Path(str(pattern)%index).replace(decoded)
        preview=root/'frames'/f'{stem}-f{frame}-preview.png'
        if preview.exists():
            parity[frame]=difference(preview,decoded)
    result['media'][stem]=dict(frames=expected,duration=info['format']['duration'],
      video=video['codec_name'],width=video['width'],height=video['height'],audio=audio and audio['codec_name'],
      audioStart=audio and audio.get('start_time'),colorRange=video.get("color_range"),previewParity=parity)
    if stem in ('landscape-audible','landscape-offline'):
        pcm=array.array('h')
        pcm.frombytes(subprocess.check_output(['ffmpeg','-v','error','-i',str(film),'-map','0:a:0','-ac','1','-ar','48000','-f','s16le','-']))
        def rms(begin,end):
            values=pcm[round(begin*48000):round(end*48000)]
            return round(math.sqrt(sum(s*s for s in values)/len(values)),2)
        levels=[rms(i*7.5+.47,i*7.5+.52) for i in range(6)]
        silence=[rms(i*7.5+2,i*7.5+3) for i in range(6)]
        assert all(level>100 for level in levels) and all(level<10 for level in silence)
        result['audio'][stem]=dict(samples=len(pcm),cueRms=levels,betweenCueRms=silence)
for frame in samples:
    result['regeneration'][frame]=difference(decode('regeneration-original',frame),decode('landscape-audible',frame))
    result['offline'][frame]=difference(decode('landscape-audible',frame),decode('landscape-offline',frame))
(root/'logs'/'independent-decode.json').write_text(json.dumps(result,indent=2)+'\n')
assert all(result['regeneration'][f]['passTolerance'] for f in samples if f!=1040)
assert not result['regeneration'][1040]['passTolerance']
assert all(item['passTolerance'] for item in result['offline'].values())
