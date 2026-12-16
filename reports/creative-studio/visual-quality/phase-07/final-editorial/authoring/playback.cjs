const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const out=process.env.PHASE07_CAPTURE_ROOT||'/tmp/phase07-editorial';
const origin=process.env.PLAYBACK_ORIGIN||'http://127.0.0.1:3367';
const names=process.argv.slice(2);
async function main(){
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 try{
  const result={};
  await fs.mkdir(path.join(out,'playback'),{recursive:true});
  for(const name of names){
   const input=path.join(out,'final',name);
   const plan=JSON.parse(await fs.readFile(input+'.json','utf8')).plan;
   const page=await browser.newPage();
   try{
    await page.goto(origin+'/final/player.html');
    const record=await page.evaluate(({file,plan})=>new Promise((resolve,reject)=>{
     const video=document.querySelector('video');
     video.src=file+'.webm';
     video.playbackRate=1;
     video.muted=false;
     const audio=new AudioContext();
     const analyser=audio.createAnalyser();
     analyser.fftSize=1024;
     audio.createMediaElementSource(video).connect(analyser);
     analyser.connect(audio.destination);
     const pcm=new Float32Array(analyser.fftSize);
     let latestTime=0, started, sampledFirst=null, maxSignal=0, audiblePolls=0, frames=0, waiting=0;
     let maxGap=0, last=-1;
     const pictures=[];
     const snapshots=[0,...plan.timeline.flatMap(shot=>[Math.min(plan.frames-1,shot.start+8), shot.start+Math.floor(shot.duration*.64)]),plan.frames-3].sort((a,b)=>a-b);
     const canvas=document.createElement('canvas');
     const ctx=canvas.getContext('2d');
     const poll=setInterval(()=>{
      analyser.getFloatTimeDomainData(pcm);
      let peak=0;
      for(const value of pcm) peak=Math.max(peak,Math.abs(value));
      maxSignal=Math.max(peak,maxSignal);
      if(peak>.004) {
       if(sampledFirst===null)sampledFirst=video.currentTime;
       audiblePolls++;
      }
     },12);
     const fail=setTimeout(()=>{clearInterval(poll);reject(new Error('Playback timed out'));},(plan.frames/30+35)*1000);
     function sample(now,m){
      frames++;
      const frame=Math.round(m.mediaTime*30);
      latestTime=m.mediaTime;
      if(last>=0)maxGap=Math.max(maxGap,m.mediaTime-last);
      last=m.mediaTime;
      while(snapshots.length && frame>=snapshots[0]){
       const requested=snapshots.shift();
       canvas.width=240;
       canvas.height=Math.round(240*video.videoHeight/video.videoWidth);
       ctx.drawImage(video,0,0,canvas.width,canvas.height);
       pictures.push({requested,frame,seconds:m.mediaTime,clockMs:Math.round(now-started),data:canvas.toDataURL('image/jpeg',.86)});
      }
      video.requestVideoFrameCallback(sample);
     }
     video.addEventListener('waiting',()=>{if(started)waiting++;});
     video.addEventListener('error',()=>{clearInterval(poll);clearTimeout(fail);reject(new Error(video.error?.message||'Playback error'));});
     video.addEventListener('ended',()=>{
      clearInterval(poll);
      clearTimeout(fail);
      const quality=video.getVideoPlaybackQuality();
      const result={speed:video.playbackRate,ended:video.ended,duration:video.duration,lastPresentedTime:latestTime,
       elapsedSeconds:(performance.now()-started)/1000,framesObserved:frames,totalVideoFrames:quality.totalVideoFrames,
       droppedVideoFrames:quality.droppedVideoFrames,largestPresentedTimeGap:maxGap,waitingEvents:waiting,
       audioGraph:audio.state,muted:video.muted,sampledFirstSignalSeconds:sampledFirst,
       maxSignal,audiblePolls,pictures};
      audio.close();
      resolve(result);
     });
     video.addEventListener('playing',()=>{
      if(started)return;
      started=performance.now();
      video.requestVideoFrameCallback(sample);
     });
     audio.resume().then(()=>video.play()).catch(error=>{
      clearInterval(poll);clearTimeout(fail);reject(error);
     });
    }),{file:name,plan});
    assert(record.speed===1&&record.ended&&record.audioGraph==='running'&&!record.muted);
    assert(Math.abs(record.elapsedSeconds-plan.frames/30)<2.5);
    assert(record.lastPresentedTime>=plan.frames/30-.15);
    const pictures=[];
    for(const {data,...frame} of record.pictures){
     const file=`${name}-${frame.requested}-f${frame.frame}.jpg`;
     await fs.writeFile(path.join(out,'playback',file),Buffer.from(data.split(',')[1],'base64'));
     pictures.push({...frame,file});
    }
    result[name]={...record,pictures};
    await fs.writeFile(path.join(out,`playback-${name}.json`),JSON.stringify(result[name],null,2)+'\n');
    console.log(name,record.elapsedSeconds,record.droppedVideoFrames,record.sampledFirstSignalSeconds);
   }finally{await page.close();}
  }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
