import array,json,math,os,re,subprocess
from pathlib import Path

root=Path('reports/creative-studio/visual-quality/phase-07/precision-quality')
src=Path(os.environ.get('PHASE07_CAPTURE_ROOT','/tmp/phase07-precision'))
review=root/'audio'
review.mkdir(exist_ok=True)
def run(*args):
    return subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
results={}
films=[src/'final'/f'{key}.webm' for key in
       ('parrot-1x1','library-16x9','media-feature-9x16','selected-icon-16x9','phase06-16x9')]
films+=list(src.glob('actions-*.webm'))
for file in films:
    pcm=array.array('f')
    pcm.frombytes(run('ffmpeg','-v','error','-threads','2','-i',str(file),'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','-').stdout)
    stats=run('ffmpeg','-hide_banner','-threads','2','-i',str(file),'-map','0:a:0','-af','ebur128=peak=true','-f','null','-').stderr.decode()
    report=stats.split('Summary:')[-1]
    lufs=re.search(r'I:\s+(-?[0-9.]+)\s+LUFS',report)
    peak=re.search(r'Peak:\s+(-?(?:[0-9.]+|inf))\s+dBFS',report)
    first=next((i for i,x in enumerate(pcm) if abs(x)>.004),None)
    source_plan=file.with_suffix('.json')
    cues=json.loads(source_plan.read_text())['plan']['audio'] if source_plan.exists() else [
        {'clipId':'gallery-scene-tap','startSample':60800,'durationSamples':7680}]
    bed=any(cue.get('startSample')==0 for cue in cues)
    if first is not None and not bed and len(cues)==1:
        diff=first-cues[0]['startSample']
    else:
        diff=None
    results[file.stem]={'decodedSamples':len(pcm),'sampleRate':48000,'decodedSeconds':len(pcm)/48000,
      'firstActiveSample':first,'integratedLufs':float(lufs.group(1)) if first is not None and lufs else None,
      'truePeakDbTP':float(peak.group(1)) if peak and peak.group(1)!='-inf' else None,
      'clippedMonoSamples':sum(abs(v)>=.9999 for v in pcm),'authoredCues':cues,
      'cueOffsetErrorSamples':diff}
    if first is not None and not file.stem.startswith('actions-'):
        run('ffmpeg','-v','error','-y','-threads','2','-i',str(file),'-map','0:a:0','-c:a','flac',str(review/(file.stem+'.flac')))
(root/'checks'/'audio.json').write_text(json.dumps(results,indent=2)+'\n')
