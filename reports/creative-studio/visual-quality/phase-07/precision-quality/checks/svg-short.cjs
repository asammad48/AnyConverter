const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const playwright = require('playwright-core');

const media = 'reports/creative-studio/visual-quality/phase-07/targeted-review/exports/selected-icon.acstudio';
async function main() {
  const output=process.env.PHASE07_OUTPUT || '/tmp/phase07-svg-review';
  const origin=process.env.PHASE07_ORIGIN || 'http://localhost:3000';
  const baseline=process.env.PHASE07_BASELINE==='1';
  await fs.mkdir(output,{recursive:true});
  const engine=process.env.PHASE07_ENGINE || 'chromium';
  const engineOptions=engine==='chromium' ? {executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']}
    : engine==='webkit' ? {executablePath:process.env.PHASE07_WEBKIT} : {};
  const browser=await playwright[engine].launch(engineOptions);
  try {
    const context=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+'/creative-studio/');
    await page.waitForFunction(()=>app?.initialized);
    if (!baseline) await context.setOffline(true);
    await page.locator('#cs-file-input').setInputFiles(media);
    await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
    const identity=await page.evaluate(async()=>{
      const composition=StudioShotComposition;
      const node=composition.mediaNodes(app.project).find(node=>node.assetId);
      const asset=app.lastOpenedUnpack.assets.get(node.assetId);
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',asset)),n=>n.toString(16).padStart(2,'0')).join('');
      return { title:app.project.title, duration:app.totalFrames, assetId:node.assetId, hash,
        nativeImage:composition.bitmapFor(node) instanceof HTMLImageElement,
        shots:app.project.shots.map(s=>({id:s.id,start:s.startFrame,duration:s.durationFrames,
          intent:s.customData.gallery.intent, title:s.customData.gallery.children.find(n=>n.id==='title').value})) };
    });
    assert.equal(identity.assetId,'sha256:'+identity.hash);
    assert.equal(identity.nativeImage,!baseline);
    assert.deepEqual(identity.shots.map(s=>s.intent),['feature','before','product','diagram','cta']);
    assert.equal(identity.duration,540);
    const exports=[];
    async function render(name,width,height,short=false){
      const job=page.waitForEvent('download',{timeout:120000});
      if(short){
        const result=await page.evaluate(({width,height})=>app.exportVideo({width,height,durationSeconds:.4,silent:true}),{width,height});
        if(!result?.success){
          job.catch(()=>{});
          exports.push({name,width,height,unavailable:result?.error||'Encoder unavailable'});
          return;
        }
      } else {
        await page.evaluate(({width,height})=>{
          Object.assign(app.project.canvas,{width,height});
          app.render();
        },{width,height});
        await page.locator('#cs-btn-export-video').click();
      }
      const received=await job;
      await received.saveAs(path.join(output,name+'.webm'));
      exports.push({name,width,height});
    }
    if(baseline) await render('selected-icon-before',1280,720);
    else {
      if(engine==='chromium') {
        await render('selected-icon',1280,720,true);
        await render('selected-icon-portrait',720,1280,true);
        await render('selected-icon-square',960,960,true);
        await render('selected-icon-1080p',1920,1080,true);
        await render('selected-icon-2160p',3840,2160,true);
      } else await render('selected-icon-'+engine,1280,720,true);
      const sampleDir=process.env.PHASE07_ICONIFY_SAMPLES;
      const samples=sampleDir ? await Promise.all([16,24,64].map(async size=>({
        size,content:await fs.readFile(path.join(sampleDir,`lock-${size}.svg`),'utf8')
      }))) : [];
      const probes=await page.evaluate(async samples=>{
        const result=[];
        const svg=(dimension,viewBox)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${dimension}" height="${dimension}"${viewBox?' viewBox="0 0 24 24"':''}><circle cx="12" cy="12" r="10" fill="#15d6b5"/></svg>`;
        const fixtures = [[16,true],[24,true],[64,true],[32,false]].map(([size,viewBox])=>({
          size,viewBox,content:svg(size,viewBox),origin:'user fixture'
        }));
        for(const sample of samples) fixtures.push({...sample,viewBox:true,origin:'Iconify Tabler API'});
        for (const {size,viewBox,content,origin} of fixtures) {
          const bytes=new TextEncoder().encode(content);
          const media=await StudioShotComposition.load(bytes,'image/svg+xml');
          try {
            const canvas=document.createElement('canvas');
            canvas.width=640;
            canvas.height=480;
            const ctx=canvas.getContext('2d');
            ctx.drawImage(media.bitmap,80,0,480,480);
            const alpha=ctx.getImageData(0,0,640,480).data;
            let edge=0,opaque=0,clear=0;
            for(let i=3;i<alpha.length;i+=4){
              if(alpha[i]===255)opaque++;
              else if(alpha[i])edge++;
              else clear++;
            }
            const filtered=document.createElement('canvas');
            filtered.width=640;
            filtered.height=480;
            StudioMediaPresenter.draw(filtered.getContext('2d'),media.bitmap,{x:80,y:0,width:480,height:480},
              {fit:'cover',look:'duotone',parallax:.08},.6,false,undefined,false,true);
            const pixels=filtered.getContext('2d').getImageData(0,0,640,480).data;
            let effectPixels=0;
            for(let i=3;i<pixels.length;i+=4) if(pixels[i]===255) effectPixels++;
            result.push({size,viewBox,origin,edge,opaque,clear,effectPixels});
          } finally { media.close(); }
        }
        return result;
      },samples);
      assert(probes.every(p=>p.opaque>10000 && p.clear>10000 && p.edge<6000 && p.effectPixels>10000));
      const rejected=await page.evaluate(async()=>{
        const invalid=['<script>0</script>','<image href="https://example.invalid/p.png"/>','<?xml-stylesheet href="https://example.invalid/s.css"?>'];
        return await Promise.all(invalid.map(async child=>{
          try {
            const media=await StudioShotComposition.load(new TextEncoder().encode(
              `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">${child}</svg>`),'image/svg+xml');
            media.close();
            return false;
          } catch { return true; }
        }));
      });
      assert.deepEqual(rejected,[true,true,true]);
      await fs.copyFile(media,path.join(output,'selected-icon.acstudio'));
      await fs.writeFile(path.join(output,'vector-probes.json'),JSON.stringify({probes,rejected},null,2));
    }
    assert.deepEqual(errors,[]);
    await fs.writeFile(path.join(output,baseline?'before-result.json':'after-result.json'),JSON.stringify({identity,exports,errors,offline:!baseline},null,2));
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
