import json,math,os,subprocess
from pathlib import Path
from PIL import Image
src=Path(os.environ.get('PHASE07_CAPTURE_ROOT','/tmp/phase07-precision'))
dest=Path('reports/creative-studio/visual-quality/phase-07/precision-quality')
expected=json.loads((src/'contact-math.json').read_text())['poses']['960x960']
n=960*960*3
stream=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-i',str(src/'final'/'parrot-1x1.webm'),'-vf','scale=in_range=full:in_color_matrix=bt709,format=rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
proof=[]
still_dir=dest/'decoded'/'parrot-native'
still_dir.mkdir(parents=True,exist_ok=True)
for entry in expected:
 raw=stream.stdout.read(n)
 assert len(raw)==n
 contact=entry['contact']
 frame=entry['frame']
 if not contact:
  if frame in [0,16,25,46,56,84,120,141,209,250,251,263,317,332,360,374]:
   Image.frombytes('RGB',(960,960),raw).save(still_dir/f'frame-{frame:04d}.png')
  continue
 tx,ty=contact['target']
 xr,yr=round(tx),round(ty)
 nearest=None
 for y in range(max(0,yr-9),min(960,yr+10)):
  for x in range(max(0,xr-9),min(960,xr+10)):
   i=(960*y+x)*3
   r,g,b=raw[i:i+3]
   color=math.sqrt((r-109)**2+(g-200)**2+(b-154)**2)
   if color<45:
    distance=math.hypot(x+.5-tx,y+.5-ty)
    nearest=distance if nearest is None else min(nearest,distance)
 proof.append({'frame':frame,'seconds':frame/30,'target':contact['target'],'nearestWingColorPixel':nearest})
 if frame%5==0 or entry['localFrame'] in {12,22,29,44,65,87}:
  Image.frombytes('RGB',(960,960),raw).save(still_dir/f'frame-{frame:04d}.png')
assert stream.wait()==0
summary={'requiredFrames':len(proof),'missingWithin9Pixels':sum(row['nearestWingColorPixel'] is None for row in proof),
 'maxDistancePixels':max(row['nearestWingColorPixel'] for row in proof if row['nearestWingColorPixel'] is not None),'frames':proof}
(dest/'checks'/'contact-pixels.json').write_text(json.dumps(summary,indent=2)+'\n')
print(summary['requiredFrames'],summary['missingWithin9Pixels'],summary['maxDistancePixels'])
