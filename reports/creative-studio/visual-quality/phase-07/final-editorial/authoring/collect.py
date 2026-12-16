import array
import filecmp
import hashlib
import json
import math
import os
import shutil
import subprocess
import zipfile
from pathlib import Path

from PIL import Image, ImageChops

source = Path(os.environ.get('PHASE07_CAPTURE_ROOT', '/tmp/phase07-editorial'))
root = Path('reports/creative-studio/visual-quality/phase-07/final-editorial')
baseline = root.parent/'precision-quality'/'exports'
color = 'scale=in_range=full:in_color_matrix=bt709,format=rgb24'

def run(*args):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout

def meta(movie):
    data = json.loads(run('ffprobe','-v','error','-count_frames','-show_entries','format=duration:stream=codec_name,width,height,color_space,color_range,nb_read_frames','-of','json',str(movie)))
    data['video'] = next(s for s in data['streams'] if s.get('width'))
    return data

def grab(movie, frames, file, *, tiles=None, scale=None, normalized=True):
    filters = ['select='+ '+'.join(f'eq(n\\,{frame})' for frame in sorted(set(frames)))]
    if normalized:
        filters.append(color)
    if scale:
        filters.append('scale='+scale)
    if tiles:
        filters.append('tile='+tiles)
    run('ffmpeg','-v','error','-y','-threads','2','-filter_threads','2','-i',str(movie),'-vf',','.join(filters),'-frames:v','1',str(file))

def small(png):
    with Image.open(png) as image:
        preview=image.convert('RGB')
        preview.thumbnail((1800,1500))
        preview.save(png.with_suffix('.jpg'),quality=84,optimize=True)

def difference(a,b):
    with Image.open(a) as left,Image.open(b) as right:
        assert left.size==right.size
        hist=ImageChops.difference(left.convert('RGB'),right.convert('RGB')).histogram()
        bins=[sum(hist[i::256]) for i in range(256)]
        total=sum(bins)
        mean=round(sum(i*count for i,count in enumerate(bins))/total,3)
        accumulated=0
        for p95,count in enumerate(bins):
            accumulated+=count
            if accumulated*100>=total*95:
                break
        return {'meanRGB':mean,'p95':p95,'passes3and10':mean<=3 and p95<=10}

def audio(movie, plan):
    pcm=array.array('f')
    pcm.frombytes(run('ffmpeg','-v','error','-threads','2','-i',str(movie),'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','-'))
    active=[i for i,value in enumerate(pcm) if abs(value)>.004]
    peak=max(map(abs,pcm),default=0)
    return {'decodedMonoSamples':len(pcm),'peak':peak,'peakDbFS':round(20*math.log10(peak),2) if peak else None,
            'activeFromSample':active[0] if active else None,'activeThroughSample':active[-1] if active else None,
            'decodedClippedSamples':sum(abs(value)>=.9999 for value in pcm),'authoredCues':plan}

def asset_hashes(project):
    with zipfile.ZipFile(project) as archive:
        result={}
        for name in archive.namelist():
            if name.startswith('assets/') and not name.endswith('/'):
                value=archive.read(name)
                computed=hashlib.sha256(value).hexdigest()
                if len(Path(name).stem)==64:
                    assert computed==Path(name).stem,(project,name,computed)
                result[name]={'sha256':computed,'bytes':len(value)}
        return result

def json_file(path,data):
    path.write_text(json.dumps(data,indent=2)+'\n')

measurement=root/'checks'/'film-measurements.json'
data=json.loads(measurement.read_text()) if measurement.exists() else {}
changed=set()
for movie in sorted((source/'final').glob('*.webm')):
    stem=movie.stem
    if not (movie.parent/(stem+'.json')).exists():
        continue
    plan=json.loads((movie.parent/(stem+'.json')).read_text())
    project=movie.with_suffix('.acstudio')
    phase=stem.startswith('phase06-')
    area=root/'phase06' if phase else root
    saved_movie=area/'exports'/movie.name
    saved_project=area/'exports'/project.name
    if stem in data and saved_movie.is_file() and saved_project.is_file() and (
        filecmp.cmp(movie,saved_movie,shallow=False) and filecmp.cmp(project,saved_project,shallow=False)):
        continue
    changed.add(stem)
    assets=asset_hashes(project)
    original=asset_hashes(baseline.parent/'phase06'/'exports'/'phase06-16x9.acstudio' if phase else baseline/project.name)
    common=set(assets)&set(original)
    assert all(assets[key]==original[key] for key in common)
    meta_data=meta(movie)
    frames=int(meta_data['video']['nb_read_frames'])
    assert frames==plan['plan']['frames']
    normalized=meta_data['video']['color_space']=='bt709' and meta_data['video']['color_range']=='pc'
    assert normalized
    # A chronological frame every second and at the end.
    moments=sorted(set(range(0,frames,30))|{frames-1})
    strip=area/'decoded'/f'{stem}-chronological.png'
    grab(movie,moments,strip,tiles=f'5x{math.ceil(len(moments)/5)}',scale='288:-2')
    small(strip)
    selected=[shot['start']+round((shot['duration']-1)*.72) for shot in plan['plan']['timeline']]
    matrix=area/'decoded'/f'{stem}-shots.png'
    grab(movie,selected,matrix,tiles=f'2x{math.ceil(len(selected)/2)}')
    small(matrix)
    proof=area/'decoded'/f'{stem}-parity.png'
    grab(movie,[plan['previewFrame']],proof)
    parity=difference(movie.parent/f'{stem}-preview.png',proof)
    from_old=baseline.parent/'phase06'/'exports'/'phase06-16x9.webm' if phase else baseline/(stem+'.webm')
    if from_old.exists():
        before=area/'decoded'/f'{stem}-before.png'
        if phase:
            old_plan=json.loads((baseline.parent/'phase06'/'checks'/'phase06-16x9.json').read_text())['plan']
            old_selected=[shot['start']+round((shot['duration']-1)*.72) for shot in old_plan['timeline']]
        else:
            old_selected=selected
        grab(from_old,old_selected,before,tiles=f'2x{math.ceil(len(selected)/2)}')
        small(before)
    for filename in (movie,project):
        shutil.copy(filename,area/'exports'/filename.name)
    shutil.copy(movie.parent/(stem+'.json'),area/'checks'/(stem+'.json'))
    data[stem]={'streams':meta_data,'chronologicalFrames':moments,'chronologicalSeconds':[round(f/30,6) for f in moments],'selectedFrames':selected,'selectedSeconds':[round(f/30,6) for f in selected],
                'previewFrame':plan['previewFrame'],'parity':parity,'assetHashes':assets,
                'retainedOriginalPayloads':len(common),'removedOriginalPayloads':sorted(set(original)-common),
                'audio':audio(movie,plan['plan']['audio'])}

motions={
    'parrot-1x1': [263,270,277,284,291,298,305,312,316,317,322,328,334,340,346,354,362,370],
    'selected-icon-16x9':[432,440,448,456,464,472,480,496,520],
    'media-feature-16x9':[140,152,164,176,188,200,212,224,236,248,260,268],
    'media-feature-9x16':[450,475,500,525,550,575,600,624,625,640,665,700],
    'phase06-16x9':[265,300,335,370,405,444,610,655,690,735,760,787,803,812,824,836,845,870],
    'library-16x9':[161,172,182,185,186,189,192,196,203,220,235,270,294,295,306,326,350,400],
    'inflation-9x16':[128,140,152,164,176,188,200,212,224],
    'csv-16x9':[20,30,40,50,60,70,80,90,100],
    'sky-9x16':[18,28,38,48,58,68,78,88,98],
    'productivity-1x1':[13,23,33,43,53,63,73,83,93],
}
for stem,frames in motions.items():
    movie=source/'final'/f'{stem}.webm'
    if movie.is_file() and (stem in changed or 'motionFrames' not in data.get(stem,{})):
        area=root/'phase06' if stem.startswith('phase06-') else root
        target=area/'decoded'/f'{stem}-motion.png'
        grab(movie,frames,target,tiles=f'6x{math.ceil(len(frames)/6)}',scale='320:-2')
        small(target)
        data[stem]['motionFrames']=frames
        data[stem]['motionSeconds']=[round(f/30,6) for f in frames]
json_file(root/'checks'/'film-measurements.json',data)


for p in sorted((source/'final').glob('phase06-*-shot*-f*.png')):
    shutil.copy(p,root/'phase06'/'decoded'/p.name)
for p in sorted((source/'final').glob('phase06-*-responsive-*.acstudio')):
    shutil.copy(p,root/'phase06'/'exports'/p.name)
for aspect in ['9x16','1x1']:
    paths=sorted((root/'phase06'/'decoded').glob(f'phase06-{aspect}-shot*-f*.png'))
    if not paths:
        continue
    images=[]
    for p in paths:
        with Image.open(p) as img:
            images.append(img.convert('RGB'))
    w,h=images[0].size
    sheet=Image.new('RGB',(w*2,h*4))
    for i,img in enumerate(images):
        sheet.paste(img,((i%2)*w,(i//2)*h))
    review=root/'phase06'/'decoded'/f'{aspect}-responsive.png'
    sheet.save(review)
    small(review)
