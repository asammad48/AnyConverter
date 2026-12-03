const fs=require('node:fs/promises');
const {chromium,firefox,webkit}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';
const engines=[
  ['chromium',chromium,{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}],
  ['firefox',firefox,{env:{...process.env,MOZ_DISABLE_CONTENT_SANDBOX:'1'},firefoxUserPrefs:{'security.sandbox.content.level':0}}],
  ['webkit',webkit,process.env.PHASE08_WEBKIT_PATH?{executablePath:process.env.PHASE08_WEBKIT_PATH}:{}]
];
const locales=[
  {id:'en',route:'/creative-studio/',merge:'Merge'},
  {id:'es',route:'/es/creative-studio/',merge:'Convergencia'},
  {id:'da',route:'/da/creative-studio/',merge:'Sammenløb'}
];
const viewports=[{width:1440,height:1000},{width:768,height:1024},{width:375,height:812}];
(async()=>{
  const results=[];
  for(const [engine,launcher,options] of engines){
    const browser=await launcher.launch(options);
    try{
      for(const locale of locales) for(const viewport of viewports){
        const page=await browser.newPage({viewport});
        const errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        const wall=performance.now();
        const row={engine,version:browser.version(),lang:locale.id,viewport};
        try{
          await page.goto(origin+locale.route,{waitUntil:'domcontentloaded'});
          await page.waitForFunction(()=>window.studioApp?.initialized);
          row.readyMs=performance.now()-wall;
          const button=page.locator('#cs-shot-gallery-mobile');
          await (await button.isVisible()?button:page.locator('#cs-shot-gallery-open')).click({timeout:4500});
          await page.locator('[data-intent=process]').click({timeout:4500});
          const detail=page.locator('[data-phase08-diagram]');
          await detail.locator('summary').click({timeout:4500});
          await detail.getByRole('button').first().click({timeout:4500});
          await detail.locator('summary').click({timeout:4500});
          row.mergeLabel=await detail.locator('option[value=merge]').first().textContent({timeout:4500});
          row.pass=row.mergeLabel===locale.merge&&errors.length===0;
        }catch(error){row.pass=false;row.error=error.message;}
        row.errors=errors;
        results.push(row);
        await page.close();
      }
    }finally{await browser.close();}
  }
  await fs.writeFile(process.argv[2],JSON.stringify(results,null,2)+'\n');
  console.log(results.filter(row=>row.pass).length+'/'+results.length);
  if(results.some(row=>!row.pass)) process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;});
