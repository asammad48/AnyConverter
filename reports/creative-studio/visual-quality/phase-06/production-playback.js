const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const root = 'reports/creative-studio/visual-quality/phase-06/evidence';
async function seek(page, frame) {
  await page.locator('#cs-timeline-scrubber').evaluate((input, frame) => {
    input.value = frame;
    input.dispatchEvent(new Event('input', { bubbles:true }));
  }, frame);
}
async function match(page, name, frame) {
  await seek(page, frame);
  const uri = await page.locator('#cs-canvas').evaluate(c=>c.toDataURL());
  const expected = PNG.sync.read(await fs.readFile(root+'/'+name+'.png')).data;
  assert.deepEqual(PNG.sync.read(Buffer.from(uri.split(',')[1],'base64')).data, expected, name);
}
async function load(page, name) {
  await page.locator('#cs-file-input').setInputFiles(root+'/'+name+'.acstudio');
  await page.waitForFunction(() => app.project.visualDirection === 'shot-gallery' && document.getElementById('cs-direction-select').value === 'shot-gallery');
}
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  const page=await b.newPage({viewport:{width:1440,height:960}});
  const url='http://localhost:3000/creative-studio/';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>app.initialized);
  await load(page,'shot-library');
  const lib=JSON.parse(await fs.readFile(root+'/journey.json'));
  const relevant=lib.libshots.filter(x=>['corridor','silhouette','shadow'].includes(x.id));
  for(const shot of relevant) await match(page,'shot-'+shot.id,shot.frame);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>app.initialized);
  await load(page,'product-explainer');
  await match(page,'master-shadow',1005);
  await match(page,'master-feature',420);
  const playback=await page.evaluate(async location=>{
    const video=document.createElement('video');
    Object.assign(video,{muted:true,preload:'auto',src:location});
    await new Promise((resolve, reject)=>{ video.onloadeddata=resolve; video.onerror=()=>reject(video.error); });
    video.currentTime=2.517;
    await new Promise(resolve=>video.onseeked=resolve);
    const raster=document.createElement('canvas');
    raster.width=video.videoWidth; raster.height=video.videoHeight;
    const ctx=raster.getContext('2d');
    ctx.drawImage(video,0,0);
    const rgba=Array.from(ctx.getImageData(0,0,1,1).data);
    video.currentTime=0;
    video.playbackRate=2;
    const ended=new Promise((resolve,reject)=>{ video.onended=resolve; video.onerror=()=>reject(video.error); });
    await video.play();
    await ended;
    return { duration:video.duration, ended:video.ended, currentTime:video.currentTime, playbackRate:video.playbackRate,
      quality:{ totalFrames:video.getVideoPlaybackQuality().totalVideoFrames, droppedFrames:video.getVideoPlaybackQuality().droppedVideoFrames }, browserHeroBackgroundRGBA:rgba };
  },'/'+root+'/product-explainer.webm');
  assert.ok(playback.ended && playback.duration>=39.95);
  const result={finalSourcePixelMatches:relevant.map(s=>s.id).concat('master-shadow','master-feature'),playback};
  await fs.writeFile(root+'/production-playback.json',JSON.stringify(result,null,2)+'\n');
  console.log(result);
  await b.close();
})().catch(e=>{console.error(e.message.slice(0,500));process.exit(1)});
