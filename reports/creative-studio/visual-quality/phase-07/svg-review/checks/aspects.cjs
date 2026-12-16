const fs=require('node:fs/promises');
const {chromium}=require('/workspace/AnyConverter/node_modules/playwright-core');
const out='/tmp/phase07-svg-production/';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try {
   const results=[];
   for (const [locale,aspect,label] of [['es','9:16','Tratamiento de medios'],['da','1:1','Mediebehandling']]) {
     const page=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});
     await page.goto('http://127.0.0.1:3325/'+locale+'/creative-studio/');
     await page.waitForFunction(()=>app?.initialized);
     await page.locator('#cs-file-input').setInputFiles(out+'media-feature.acstudio');
     await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
     const panel=page.locator('#cs-shot-gallery-editor');
     if (!await panel.evaluate(el=>el.open)) await panel.locator(':scope > summary').click();
     await panel.getByText(label,{exact:true}).waitFor();
     await panel.locator('select').first().selectOption(aspect);
     const scale=await page.evaluate(()=>[app.project.canvas.width,app.project.canvas.height]);
     const event=page.waitForEvent('download',{timeout:120000});
     await page.locator('#cs-btn-export-video').click();
     const name='media-feature-'+aspect.replace(':','x')+'.webm';
     await (await event).saveAs(out+name);
     results.push({locale,aspect,scale,name});
     await page.close();
   }
   await fs.writeFile(out+'aspect-results.json',JSON.stringify(results,null,2));
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
