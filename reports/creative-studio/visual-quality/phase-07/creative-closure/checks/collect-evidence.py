import os
import hashlib,json,re,shutil,subprocess,zipfile,sys
from pathlib import Path
from PIL import Image,ImageChops
source=Path(os.environ.get('PHASE07_OUTPUT', '/tmp/phase07-creative/final'))
root=Path('reports/creative-studio/visual-quality/phase-07/creative-closure')
previous=root.parent/'svg-review'
def run(*args):
 return subprocess.run(args,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
def frame_expr(frames):
 return '+'.join(f'eq(n\\,{n})' for n in frames)
def grab(movie,filter,out):
 run('ffmpeg','-v','error','-y','-threads','2','-i',str(movie),'-vf',filter,'-frames:v','1',str(out))
def hash_bytes(data):
 return hashlib.sha256(data).hexdigest()
filter_name=sys.argv[1] if len(sys.argv)>1 else None
def existing(name):
 path=root/'checks'/f'{name}.json'
 return json.loads(path.read_text()) if filter_name and path.exists() else {}
archive_assets=existing('archive-assets')
video_info=existing('streams')
parity=existing('preview-export-parity')
for movie in sorted(source.glob('*.webm')):
 name=movie.stem
 if filter_name and name!=filter_name:
  continue
 archive=movie.with_suffix('.acstudio')
 if not archive.exists():
  continue
 frames=sorted(int(p.stem.rsplit('-',1)[1]) for p in source.glob(f'{name}-preview-*.png'))
 if not frames:
  continue
 for p in [movie,archive]: shutil.copy(p,root/'exports'/p.name)
 with zipfile.ZipFile(archive) as z:
  items=[]
  for entry in z.namelist():
   if not entry.startswith('assets/'):
    continue
   data=z.read(entry)
   digest=hash_bytes(data)
   assert Path(entry).stem==digest,(archive,entry)
   items.append({'entry':entry,'sha256':digest,'bytes':len(data)})
  archive_assets[archive.name]=items
 meta=run('ffprobe','-v','error','-count_frames','-show_entries','format=duration:stream=codec_name,width,height,color_range,color_space,nb_read_frames','-of','json',str(movie))
 video_info[name]=json.loads(meta.stdout)
 stream=next(item for item in video_info[name]['streams'] if item.get('width'))
 normalization='scale=in_range=full:in_color_matrix=bt709,format=rgb24,' if (stream.get('color_range'),stream.get('color_space'))==('pc','bt709') else ''
 tile='tile=2x3' if len(frames)==5 else 'tile=2x2'
 grab(movie,f'select={frame_expr(frames)},{normalization}{tile}',root/'decoded'/f'{name}-contact.png')
 if name.startswith(('media-feature','selected-icon')):
  assert normalization,stream
  result=[]
  for n in frames:
   preview=source/f'{name}-preview-{n}.png'
   normalized=root/'decoded'/f'{name}-frame-{n}.png'
   grab(movie,f'select={frame_expr([n])},scale=in_range=full:in_color_matrix=bt709,format=rgb24',normalized)
   a=Image.open(preview).convert('RGB'); b=Image.open(normalized).convert('RGB')
   hist=ImageChops.difference(a,b).histogram()
   bins=[sum(hist[i::256]) for i in range(256)]
   total=sum(bins)
   mean=sum(i*x for i,x in enumerate(bins))/total
   acc=0
   for i,x in enumerate(bins):
    acc+=x
    if acc*100>=95*total: break
   result.append({'frame':n,'mae':round(mean,3),'p95':i,'withinReviewedTolerance':mean<=3 and i<=10})
  parity[name]=result
  qc=run('ffmpeg','-hide_banner','-threads','2','-i',str(movie),'-vf','blackdetect=d=0:pix_th=0.05','-af','ebur128=peak=true','-f','null','-').stderr.decode()
  q=qc.rsplit('Summary:',1)[-1]
  black=re.findall(r'black_start:[^\r\n]+',qc)
  (root/'checks'/f'{name}-audio-and-black-frames.txt').write_text('Black-frame detector segments: '+str(black)+'\n'+q.split('[out#')[0])
for name,data in [('archive-assets',archive_assets),('streams',video_info),('preview-export-parity',parity)]:
 (root/'checks'/f'{name}.json').write_text(json.dumps(data,indent=2)+'\n')
for key,fr in {'media-feature':[277,330,400,460,520,600],'selected-icon':[324,345,360,379,403,430]}.items():
 movie=source/f'{key}-16x9.webm'
 if movie.exists():
  grab(movie,f'select={frame_expr(fr)},scale=in_range=full:in_color_matrix=bt709,format=rgb24,tile=3x2',root/'decoded'/f'{key}-motion.png')
for name in ['media-feature','selected-icon']:
 old=previous/'exports'/f'{name}.webm'
 samples=sorted(int(p.stem.rsplit('-',1)[1]) for p in source.glob(f'{name}-16x9-preview-*.png'))
 if old.exists() and samples:
  filter=f'select={frame_expr(samples)},scale=in_range=full:in_color_matrix=bt709,format=rgb24,tile=2x3'
  grab(old,filter,root/'decoded'/f'{name}-16x9-before-contact.png')
