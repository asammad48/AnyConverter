const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('/workspace/AnyConverter/node_modules/playwright-core');
const out='/tmp/phase07-svg-production/';
const route='http://127.0.0.1:3325/creative-studio/';
const scope='#cs-shot-gallery-editor';
const errors=[];
const playable = async page => {
  const data=await page.evaluate(() => [app.fps,app.totalFrames, app.project.shots.map(s=>[s.startFrame,s.durationFrames]),app.project.audioClips.map(c=>[c.clipId,c.startSample,c.durationSamples])]);
  assert.deepEqual(data.slice(0,2),[30,750]);
  return data;
};
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try {
   const context=await browser.newContext({viewport:{width:1480,height:960},acceptDownloads:true});
   await context.tracing.start({snapshots:true});
   const page=await context.newPage();
   page.on('pageerror',error=>errors.push(error.message));
   page.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss();});
   await page.goto(route);
   await page.waitForFunction(()=>window.studioApp?.initialized);
   const change=async(control,value)=>control.evaluate((el,value)=>{
     el.value = value;
     el.dispatchEvent(new Event('input',{bubbles:true}));
     el.dispatchEvent(new Event('change',{bubbles:true}));
   },String(value));
   async function shot(intent,frames,fields) {
      await page.locator('#cs-shot-gallery-open').click();
      await page.locator('[data-intent="'+intent+'"]').click();
      const panel=page.locator(scope);
      for (const [field,value] of Object.entries(fields)) await panel.locator('[data-field="'+field+'"]').fill(value);
      await page.locator('#cs-shot-duration').fill(String(frames));
      await page.locator('#cs-shot-duration').blur();
      return panel;
   }
   async function file(panel,path,license,attribution,sourceUrl) {
      const input=panel.locator('[data-slot]').first();
      await input.setInputFiles(path);
      await panel.getByText(path.split('/').at(-1),{exact:false}).waitFor();
      for (const [label,value] of [['License or usage rights',license],['Attribution',attribution],['Source link',sourceUrl]]) {
        if (!value) continue;
        const field=panel.getByLabel(label,{exact:true}).first();
        await field.fill(value);
        await field.blur();
      }
      if (path.endsWith('/earth.jpg')) {
        const id=panel.getByLabel('License identifier',{exact:true}).first();
        await id.fill('PDM-1.0'); await id.blur();
      } else await panel.getByLabel('I own publishing rights to this media',{exact:true}).first().check();
      await panel.getByLabel('I reviewed the source license and restrictions',{exact:true}).first().check();
   }
   async function treatment(panel,list) {
     const header=panel.getByText('Media treatment',{exact:true}).first();
     if (!await header.evaluate(el=>el.parentElement.open)) await header.click();
     for (const [name,value] of Object.entries(list)) {
       const control=panel.getByLabel(name,{exact:true}).first();
       if (await control.evaluate(el=>el.tagName==='SELECT')) await control.selectOption(value);
       else await change(control,value);
     }
   }
   async function still(p,name) {
     const uri=await p.locator('#cs-canvas').evaluate(el=>el.toDataURL());
     await fs.writeFile(out+name,Buffer.from(uri.split(',')[1],'base64'));
     return uri;
   }
   async function seek(p,frame) {
     await change(p.locator('#cs-timeline-scrubber'),frame);
     await p.waitForFunction(frame=>app.currentFrame===frame && !app.pendingMediaPreview,frame);
   }
   async function download(p,id,name) {
     const job=p.waitForEvent('download',{timeout:120000});
     await p.locator(id).click();
     await (await job).saveAs(out+name);
   }
   const photo=await shot('feature',125,{title:'One original. A web-ready copy.',item0:'Keep the master photo',item1:'Make a copy for the web',caption:'Start with the full-resolution original.'});
   await seek(page,70);
   await still(page,'film-before.png');
   await file(photo,out+'earth.jpg','Public domain (NASA imagery)','NASA / Apollo 17 crew','https://images.nasa.gov/details/as17-148-22727');
   await treatment(photo,{'Fit':'cover','Horizontal focal point':.56,'Vertical focal point':.54,'Parallax':.13,'Corner radius':.06,'Shadow':.36});
   await photo.getByLabel('Instrumental backing',{exact:true}).check();
   await still(page,'film-after.png');
   const screen=await shot('product',145,{title:'Choose WebP or JPEG',caption:'Set the output format and check the dimensions.'});
   await file(screen,out+'converter-controls.png','Original capture of AnyConverter','AnyConverter');
   await treatment(screen,{'Device frame':'laptop','Fit':'contain','Corner radius':.035,'Glare':.05,'Shadow':.36});
   const clip=await shot('product',180,{title:'Compare the preview and result',caption:'Check the copy before saving it.'});
   await file(clip,out+'first-take.webm','Original capture of AnyConverter','AnyConverter');
   await treatment(clip,{'Device frame':'browser','Fit':'contain','Frame overlay start (shot fraction)':.06,'Frame overlay end (shot fraction)':.91,'Corner radius':.025,'Shadow':.30});
   await seek(page,365);
   await still(page,'film-before-replace.png');
   await file(clip,out+'converter-take.webm','Original capture of AnyConverter','AnyConverter');
   await seek(page,365);
   await still(page,'film-after-replace.png');
   const react=await shot('reaction',175,{title:'Look for the details that matter',caption:'Check that the subject is still clear at the new size.'});
   await file(react,out+'parrot-strip.png','Original AnyConverter artwork','AnyConverter');
   await react.getByText('Pose atlas',{exact:true}).first().click();
   await react.getByLabel('Columns',{exact:true}).first().fill('8');
   await react.getByRole('button',{name:'Use grid'}).first().click();
   for (const [index,name] of ['Calm','Blink','Talk','Shock','Excited','Recoil','Point','Exit'].entries()) {
      await react.getByLabel('Pose name',{exact:true}).nth(index).fill(name);
      const role=react.locator('select').filter({has:page.locator('option[value=react]')}).nth(index);
      await role.selectOption(index === 2 ? 'talk' : [3,4,6].includes(index) ? 'react' : 'idle');
   }
   await change(react.locator('[data-blocking=scale]').first(),1.2);
   await react.getByLabel('Reaction chirp',{exact:true}).check();
   await shot('cta',125,{title:'Make your web copy',action:'Convert a photo',caption:'Choose a photo and make a shareable copy in AnyConverter.'});
   const plan=await playable(page);
   const frames=[70,226,320,365,454,540,675];
   const previews={};
   for(const frame of frames) {
     await seek(page,frame);
     previews[frame]=await still(page,'film-preview-'+frame+'.png');
   }
   await download(page,'#cs-btn-save-project','media-feature.acstudio');
   await download(page,'#cs-btn-export-video','media-feature.webm');
   const result=await page.evaluate(()=>({ mime:app.lastExportResult.mimeType, precise:app.lastExportResult.frameAccurate }));
   const fresh=await browser.newContext({viewport:{width:1480,height:960},acceptDownloads:true});
   const next=await fresh.newPage();
   await next.goto(route);
   await next.waitForFunction(()=>window.studioApp?.initialized);
   await next.locator('#cs-file-input').setInputFiles(out+'media-feature.acstudio');
   await next.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length === 5);
   const reopened=[];
   for (const frame of frames) {
     await seek(next,frame);
     reopened.push({frame,pngExact:await still(next,'film-reopened-'+frame+'.png')===previews[frame]});
   }
   const manifest=await next.evaluate(async()=>Promise.all(app.project.assets.map(async asset=>{
     const bytes=app.lastOpenedUnpack.assets.get(asset.id);
     const digest=await crypto.subtle.digest('SHA-256',bytes);
     const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
     return {...asset,hashMatches:asset.id==='sha256:'+hash};
   })));
   assert(manifest.every(x=>x.hashMatches));
   await seek(next,670);
   const reopenedPanel=next.locator(scope);
   if (!await reopenedPanel.evaluate(el=>el.open)) await reopenedPanel.locator(':scope > summary').click();
   await reopenedPanel.locator('[data-field=action]').fill('Open Image Converter');
   await download(next,'#cs-btn-save-project','media-feature-reopened.acstudio');
   await download(next,'#cs-btn-export-video','media-feature-reopened.webm');
   await context.tracing.stop({path:out+'production-trace.zip'});
   await fs.writeFile(out+'production-result.json',JSON.stringify({plan,result,reopened,manifest,errors},null,2));
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({plan,result,reopened}));
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
