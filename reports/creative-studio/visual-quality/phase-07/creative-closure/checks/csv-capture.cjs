const { chromium }=require('playwright-core');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1160,height:850},acceptDownloads:true});
  page.on('requestfailed',r=>console.error(r.url(),r.failure()?.errorText));
  page.on('pageerror',e=>console.error(e.message));
  page.on('dialog',async d=>{console.error(d.message());await d.dismiss();});
  await page.route('https://cdnjs.cloudflare.com/ajax/libs/**',route=>{
   const name=new URL(route.request().url()).pathname.split('/').at(-1);
   return route.fulfill({path:process.env.PHASE07_CDN_FIXTURES+'/'+name,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto(process.env.STUDIO_TEST_ORIGIN+'/csv-query/');
  const csv=Buffer.from('name,qty\ntea,2\ncoffee,1\n');
  await page.locator('#query-csv-input').fill(csv.toString('utf8'));
  await page.locator('#btn-load-pasted-csv').click();
  await page.locator('#btn-run-query').click({timeout:25000});
  const exportJson=page.locator('#btn-export-json');
  await exportJson.waitFor({timeout:25000});
  await page.locator('#results-section').screenshot({path:process.env.PHASE07_OUTPUT+'/csv-query-results.png'});
  const pending=page.waitForEvent('download');
  await exportJson.click();
  const d=await pending;
  const text=await fs.readFile(await d.path(),'utf8');
  assert.deepEqual(JSON.parse(text).map(row=>row.name),['tea','coffee']);
  await fs.writeFile(process.env.PHASE07_OUTPUT+'/csv-query-result.json',text);
 } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
