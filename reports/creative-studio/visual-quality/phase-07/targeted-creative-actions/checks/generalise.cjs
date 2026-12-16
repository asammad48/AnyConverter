const fs=require('node:fs/promises');
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const root=process.env.STUDIO_TEST_ORIGIN||'http://127.0.0.1:3349';
const out=process.env.PHASE07_OUTPUT||'/tmp/phase07-actions';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({acceptDownloads:true});
  await page.goto(root+'/creative-studio/');
  await page.waitForFunction(()=>app?.initialized);
  await page.locator('#cs-shot-gallery-open').click();
  await page.locator('[data-intent="diagram"]').click();
  const panel=page.locator('#cs-shot-gallery-editor');
  await panel.getByText('Scene actions',{exact:true}).click();
  const field=panel.locator('[data-scene-actions]');
  async function apply(){
   await panel.locator('[data-apply-scene-actions]').click();
   await panel.getByText('Scene actions applied.',{exact:true}).waitFor();
  }
  await panel.getByRole('button',{name:'Load example'}).click();
  await apply();
  const template=JSON.parse(await field.inputValue());
  assert.equal(template.objects.length,2);
  const samples=[['North tank',45],['East tank',70],['South tank',26]];
  const scene={version:1,objective:'Compare three rainwater tanks at equal capacity',intent:'Data comparison',
   replaceVisual:true,objects:samples.flatMap(([name,value],i)=>[
    {id:'label-'+i,kind:'text',x:.5,y:.12+i*.3,w:.67,h:.10,label:name+' · '+value+' L'},
    {id:'bar-'+i,kind:'bar',x:.5,y:.22+i*.3,w:.82,h:.09,value,max:100,tone:'blue',
     keys:[{frame:0,opacity:0},{frame:15+i*17,opacity:1}]}
   ]),links:[]};
  await field.fill(JSON.stringify(scene));await apply();
  await panel.locator('[data-field="title"]').fill('Which rainwater tank is fullest?');
  await panel.locator('[data-field="caption"]').fill('Each tank holds 100 litres. Blue bars show stored water.');
  for(const [selector,file] of [['#cs-btn-save-project','rainwater.acstudio'],['#cs-btn-export-video','rainwater.webm']]){
   const pending=page.waitForEvent('download',{timeout:90000});
   await page.locator(selector).click();
   await (await pending).saveAs(out+'/'+file);
  }
  const fallback=await browser.newPage();
  await fallback.goto(root+'/creative-studio/');
  await fallback.waitForFunction(()=>app?.initialized);
  await fallback.locator('#cs-shot-gallery-open').click();
  await fallback.locator('[data-intent="feature"]').click();
  await fallback.locator('#cs-shot-gallery-editor').getByRole('button',{name:'Assets',exact:true}).first().click();
  const tray=fallback.getByRole('dialog',{name:'Assets'});
  const brief='Organize a schedule and milestones for a neighborhood seed swap';
  await tray.getByRole('searchbox').fill(brief);
  const recommendations=await tray.locator('article h3').allTextContents();
  assert(recommendations.length);
  await tray.getByRole('searchbox').fill('Explain why a centipede has different numbers of legs');
  const unmatched=await tray.locator('article h3').allTextContents();
  await fs.writeFile(out+'/generalisation.json',JSON.stringify({
   proceduralStarter:{input:'Load example control',system:template},
   manualDataScene:{input:samples,capacity:100,system:'Bar lengths computed from the supplied data',manual:'Scene, framing and captions authored'},
   keyword:{brief,recommendations,unmatched},
   automatedStoryboard:'Not tested',optionalExternalAI:'Not used'
  },null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
