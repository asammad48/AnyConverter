const { chromium } = require('playwright-core');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const root=process.cwd();
const out=process.env.PHASE07_OUTPUT || '/tmp/phase07-creative';
const origin=process.env.STUDIO_TEST_ORIGIN || 'http://127.0.0.1:3335';
const review='reports/creative-studio/visual-quality/phase-07/svg-review/exports';
const panel='#cs-shot-gallery-editor';
const cases = {
 inflation: ['explain','9:16',[
  ['number',102,{title:'The same cash buys less', value:'$12',unit:'weekly snack budget',source:'Hypothetical example',caption:'Keep your budget fixed at twelve dollars.'}],
  ['comparison',128,{title:'When the shelf price rises',label0:'$3 EACH',label1:'$4 EACH',item0:'$12 buys 4 snacks',item1:'$12 buys 3 snacks',caption:'One quarter fewer snacks with the same cash.'}],
  ['diagram',126,{title:'Inflation and buying power',item0:'Prices rise broadly',item1:'Your budget stays fixed',item2:'It buys less',caption:'A rise across many prices erodes purchasing power.'}]
 ]],
 csv: ['product','16:9',[
  ['comparison',128,{title:'From CSV rows to JSON records',label0:'CSV INPUT',label1:'JSON OUTPUT',item0:'name,qty • tea,2',item1:'[{"name":"tea","qty":"2"}]',caption:'The first row supplies the field names.'}],
  ['product',143,{title:'Export JSON from CSV Query',caption:'The result table is the input to the JSON export.'}],
  ['cta',101,{title:'Check the resulting JSON',action:'Validate the array',caption:'Check field names and data types before importing.'}]
 ]],
 parrot: ['playful','1:1',[
  ['reaction',120,{title:'The latch will not lift',caption:'Kea tries pulling straight up. It does not move.'}],
  ['shoulder',131,{title:'Look at the hinge',caption:'The latch turns before it lifts.'}],
  ['freeze',124,{title:'Turn first. Then lift.',caption:'Kea changes the order and opens the latch.'}]
 ]],
 library: ['cinematic','16:9',[
  ['corridor',149,{title:'Closing time',caption:'An unexplained tap comes from behind the stacks.'}],
  ['corridor',146,{title:'Then silence',caption:'The corridor is empty. The sound does not repeat.'}],
  ['quote',120,{title:'Was it the shelf or the floor?',source:'THE NIGHT LOG',caption:'The librarian leaves the question open.'}]
 ]],
 sky: ['editorial','9:16',[
  ['hero',110,{title:'Why does the sky look blue?',eyebrow:'LIGHT THROUGH AIR',caption:'Sunlight contains many visible wavelengths.'}],
  ['diagram',149,{title:'Air scatters sunlight',item0:'Sunlight meets air',item1:'Blue scatters more',item2:'Red scatters less',caption:'Shorter visible wavelengths scatter more strongly.'}],
  ['comparison',128,{title:'Look away from the Sun',label0:'DIRECT PATH',label1:'SCATTERED LIGHT',item0:'Light from the Sun',item1:'Blue reaches you from many directions',caption:'That scattered light gives the daytime sky its colour.'}]
 ]],
 productivity: ['corporate','1:1',[
  ['process',120,{title:'Stop rebuilding the same checklist',item0:'Save the routine',item1:'Start from the checklist',item2:'Review exceptions',caption:'Write the steps once, then reuse them.'}],
  ['comparison',117,{title:'Give each job a clear next step',label0:'FROM SCRATCH',label1:'FROM A CHECKLIST',item0:'Recall every step',item1:'Check what is already done',caption:'Make the sequence visible before handoff.'}],
  ['cta',105,{title:'Start with one recurring job',action:'Build a checklist',caption:'Choose the workflow your team repeats every week.'}]
 ]]
};
async function run() {
 const mode=process.argv[2];
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try {
 const page=await browser.newPage({viewport:{width:1480,height:940},acceptDownloads:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',async d=>{console.error(d.message());errors.push(d.message());await d.dismiss();});
 await page.goto(origin+'/creative-studio/');
 await page.waitForFunction(()=>app?.initialized);
 const host=page.locator(panel);
 const open=async()=>{if(!await host.evaluate(el=>el.open)) await host.locator(':scope > summary').click();};
 const field=(id)=>host.locator('[data-field="'+id+'"]');
 const direction=(id)=>host.locator('[data-gallery-direction]').selectOption(id);
 const save=async(id,name)=>{const download=page.waitForEvent('download',{timeout:270000});await page.locator(id).click(); await (await download).saveAs(path.join(out,name));};
 const aspect=async ratio=>host.locator('select').first().selectOption(ratio);
 const seek=async n=>{
  await page.locator('#cs-timeline-scrubber').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));},n);
  await page.waitForFunction(n=>app.currentFrame===n && !app.pendingMediaPreview,n);
 };
 const select=async idx=>{await page.locator('#cs-shot-select').selectOption(String(idx));await open();};
 if(mode==='prompt'){
   const brief='Show a reusable workflow and checklist for a team dispatching returned parcels.';
   const gallery=page.locator('#cs-shot-gallery-open');
   await gallery.click();
   await page.locator('[data-intent=feature]').click();
   await host.getByRole('button',{name:'Assets',exact:true}).first().click();
   const tray=page.getByRole('dialog',{name:'Assets'});
   await tray.getByRole('searchbox').fill(brief);
   const cards=await tray.locator('article h3').allTextContents();
   assert.ok(cards.length);
   await tray.locator('article').first().getByRole('button',{name:'Insert',exact:true}).click();
   await tray.waitFor({state:'detached'});
   const chosen=await page.evaluate(()=>StudioShotComposition.mediaNodes(app.project).find(n=>n.visual)?.visual);
   await fs.writeFile(path.join(out,'prompt-probe.json'),JSON.stringify({brief,cards,chosen,mode:'selected procedural asset in the default gallery feature shot'},null,2));
   return;
 }
 let probe=null;
 if (['media-feature','selected-icon'].includes(mode)) {
  await page.locator('#cs-file-input').setInputFiles(path.join(root,review,mode+'.acstudio'));
  await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
  for(let i=0;i<5;i++){
   await select(i);
   await direction(mode==='selected-icon'?'explain':i===3?'playful':'product');
   if(mode==='media-feature' && i===3){
    await host.locator('[data-blocking="scale"]').first().evaluate(el=>{
     el.value='1.03';
     el.dispatchEvent(new Event('input',{bubbles:true}));
     el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await field('title').fill('Check the crest and beak');
    await field('caption').fill('Fine edges can become harder to read in a smaller copy.');
   }
   if(mode==='media-feature' && i===1){
    await host.locator('[data-observed-format]').selectOption('PNG');
    const rejection=await page.evaluate(()=>app.exportVideo({silent:true,durationSeconds:1}));
    assert.match(rejection.error,/headline disagrees/);
    await field('title').fill('Select PNG and check the size');
    await field('caption').fill('PNG is selected. Check width and height before converting.');
   }
  }
 } else {
  const [profile,ratio,shots]=cases[mode];
  if (mode==='sky') {
   const brief='Why does sunlight scattered by air make the daytime sky look blue?';
   await page.locator('#cs-shot-gallery-open').click();
   await page.locator('#cs-gallery-search').fill(brief);
   probe={brief,matchingCards:await page.locator('.cs-gallery-card').count(),mode:'gallery search only'};
   assert.equal(probe.matchingCards,0);
   await page.locator('dialog.cs-shot-gallery button').first().click();
  }
  for(let i=0;i<shots.length;i++){
   const [intent,frames,fields]=shots[i];
   await page.locator('#cs-shot-gallery-open').click();
   await page.locator('#cs-gallery-search').fill('');
   await page.locator('[data-intent="'+intent+'"]').click();
   await open();
   if(i===0) await aspect(ratio);
   await direction(profile);
   if((mode==='parrot' && intent==='shoulder') || (mode==='csv' && intent==='product')){
    const filename=mode==='parrot'?'latch.svg':'csv-query-results.png';
    const prop=host.locator(mode==='parrot'?'[data-slot="prop"]':'[data-slot="visual"]');
    await prop.setInputFiles(path.join(out,filename));
    await host.getByText(filename,{exact:false}).waitFor();
    const controls=prop.locator('xpath=ancestor::fieldset[1]');
    await controls.getByLabel('I own publishing rights to this media',{exact:true}).check();
    await controls.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();
    if(mode==='csv'){
      await host.locator('[data-observed-format]').selectOption('JSON');
      await controls.getByText('Media treatment',{exact:true}).click();
      await controls.getByLabel('Device frame',{exact:true}).selectOption('browser');
    }
   }
   for(const [id,value] of Object.entries(fields)) await field(id).fill(value);
   await page.locator('#cs-shot-duration').fill(String(frames));
   await page.locator('#cs-shot-duration').blur();
  }
  await page.locator('#cs-project-title').fill(mode);
 }
 const diagnostics={};
 const frameRecords={};
 await page.evaluate(()=>{
  const original=CreativeDirector.renderShot;
  window.creativeExportAuditor=null;
  CreativeDirector.renderShot=function(...args){
   const result=original.apply(this,args);
   if(window.creativeExportAuditor && result?.gallery){
    const warnings=result.warnings.filter(w=>['text','outside','formatMismatch'].includes(w.type)).map(w=>[w.type,w.roles]);
    window.creativeExportAuditor.push([args[3],args[2].id,warnings]);
   }
   return result;
  };
 });
 await page.evaluate(()=>{
  window.creativeWarnings=[];
  const previous=app.shotGallery.afterRender.bind(app.shotGallery);
  app.shotGallery.afterRender=report=>{previous(report);window.creativeWarnings=report?.warnings||[];};
 });
 const shots=await page.evaluate(()=>app.project.shots.map(s=>[s.id,s.startFrame,s.durationFrames,s.customData.gallery.intent,s.headline,s.customData.gallery.direction]));
 const mainAspect=cases[mode]?.[1] || '16:9';
 const formats=cases[mode]?[mainAspect]:['16:9','9:16','1:1'];
 for(const ratio of formats){
  await select(0);
  await aspect(ratio);
  const key=mode+'-'+ratio.replace(':','x');
  const boundaries=shots.flatMap((s,index)=>[s[1],s[1]+Math.min(8,s[2]-1),s[1]+Math.floor(s[2]*.55),s[1]+s[2]-1]);
  diagnostics[ratio]=[];
  for(const frame of boundaries){
   await seek(frame);
   const warnings=await page.evaluate(()=>window.creativeWarnings.filter(w=>['text','outside','timing','formatMismatch'].includes(w.type)));
   if(warnings.length)diagnostics[ratio].push({frame,warnings});
  }
  for(const s of shots){
   const frame=s[1]+Math.floor(s[2]*.55);
   await seek(frame);
   const png=await page.locator('#cs-canvas').evaluate(el=>el.toDataURL());
   await fs.writeFile(path.join(out,key+'-preview-'+frame+'.png'),Buffer.from(png.split(',')[1],'base64'));
  }
  await save('#cs-btn-save-project',key+'.acstudio');
  await page.evaluate(()=>window.creativeExportAuditor=[]);
  await save('#cs-btn-export-video',key+'.webm');
  frameRecords[ratio]=await page.evaluate(()=>{
   const samples=window.creativeExportAuditor;
   window.creativeExportAuditor=null;
   const warnings={};
   for(const [frame,shot,issues] of samples){
    for(const [type,roles] of issues){
     const key=[shot,type,roles.join(',')].join(':');
     if(!warnings[key])warnings[key]={first:frame,last:frame,count:0};
     warnings[key].last=frame;
     warnings[key].count++;
    }
   }
   return {samples:samples.length,uniqueFrames:new Set(samples.map(([frame])=>frame)).size,warnings};
  });
 }
 assert.equal(errors.length,0,JSON.stringify(errors));
 await fs.writeFile(path.join(out,mode+'.json'),JSON.stringify({shots,formats,probe,errors,diagnostics,frameRecords},null,2));
 } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
