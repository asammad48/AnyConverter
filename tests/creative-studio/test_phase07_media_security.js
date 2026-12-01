const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

async function main() {
  const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox'] });
  try {
    const page = await browser.newPage({viewport:{width:1440,height:960}});
    const reports = {};
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://localhost:3000/creative-studio/');
    await page.waitForFunction(()=>app?.initialized);
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const panel=page.locator('#cs-shot-gallery-editor');
    const file=panel.locator('[data-slot]').first();
    const status=panel.locator('fieldset > span[role=status]').first();
    const template = body=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">'+body+'</svg>');
    const id = () => page.evaluate(()=>StudioShotComposition.mediaNodes(app.project)[0].assetId);
    await file.setInputFiles({name:'valid.svg',mimeType:'image/svg+xml',buffer:template('<rect width="40" height="40" fill="#76ae91"/>')});
    await status.getByText('valid.svg',{exact:false}).waitFor();
    const original=await id();
    const oversized=Buffer.alloc(33);
    Buffer.from([137,80,78,71,13,10,26,10]).copy(oversized);
    oversized.write('IHDR',12);
    oversized.writeUInt32BE(8192,16);
    oversized.writeUInt32BE(8192,20);
    const denied=[
      ['script.svg','image/svg+xml',template('<script>void 0</script>'),'Choose a PNG'],
      ['event.svg','image/svg+xml',template('<rect width="4" height="4" onload="void 0"/>'),'Choose a PNG'],
      ['external.svg','image/svg+xml',template('<image href="https://example.invalid/image.png"/>'),'Choose a PNG'],
      ['active.svg','image/svg+xml',template('<foreignObject width="10" height="10"/>'),'Choose a PNG'],
      ['oversized.png','image/png',oversized,'Choose a PNG'],
      ['invalid.glb','model/gltf-binary',Buffer.from('GLB'),'Use a self-contained'],
      ['codec.webm','video/webm',Buffer.from('bad codec signature'),'Choose a PNG']
    ];
    for(const [name,mimeType,buffer,expected] of denied){
      await file.setInputFiles({name,mimeType,buffer});
      await status.getByText(expected,{exact:false}).waitFor();
      assert.equal(await id(),original);
    }
    reports.denied=denied.map(row=>row[0]);
    const license=panel.getByLabel('License identifier',{exact:true});
    const checkRights=()=>page.evaluate(()=>app.exportVideo({ requirePublishable:true, silent:true }));
    assert.equal((await checkRights()).blocked,true);
    for (const value of ['CC-BY-NC-4.0','CC-BY-ND-4.0','CC-BY-SA-4.0']) {
      await license.fill(value); await license.blur();
      assert.equal((await checkRights()).blocked,true);
    }
    reports.rights=['unknown','NC','ND','unconfirmed SA'];
    await panel.getByLabel('Remove photo metadata on import',{exact:true}).check();
    await file.setInputFiles(process.env.PHASE07_TEST_PHOTO || 'reports/creative-studio/visual-quality/phase-06/evidence/feature-screen.png');
    await status.getByText('.png',{exact:false}).waitFor();
    reports.privacy=await page.evaluate(()=>app.project.assets.at(-1).extractionMethod);
    assert.equal(reports.privacy,'local-metadata-stripped');
    await panel.getByText('Pose atlas',{exact:true}).click();
    await panel.getByLabel('Columns',{exact:true}).fill('1');
    await panel.getByLabel('Rows',{exact:true}).fill('1');
    await panel.getByRole('button',{name:'Use grid'}).click();
    await panel.getByLabel('Pose name',{exact:true}).fill('Privacy test');
    await panel.getByRole('img',{name:'Pose edges on dark and light backgrounds'}).waitFor();
    const columns=panel.getByLabel('Columns',{exact:true});
    await columns.fill('9');
    await panel.getByRole('button',{name:'Use grid'}).click();
    await panel.getByText('Use up to 32 cells',{exact:false}).waitFor();
    await file.setInputFiles('tests/creative-studio/fixtures/external_input_video.mp4');
    await status.getByText('Footage is silent',{exact:false}).waitFor();
    assert.equal(await page.evaluate(()=>!!StudioShotComposition.mediaNodes(app.project)[0].atlas),false);
    reports.atlas=['grid validation','edge preview','replacement clears atlas'];
    const duration=page.locator('#cs-shot-duration');
    await duration.fill('240');
    await duration.blur();
    const seek = async frame => {
      await page.locator('#cs-timeline-scrubber').evaluate((control, frame)=>{
        control.value=frame;
        control.dispatchEvent(new Event('input',{bubbles:true}));
      },frame);
      await page.waitForFunction(frame=>app.currentFrame===frame && !app.pendingMediaPreview,frame);
      const uri=await page.evaluate(()=>StudioShotComposition.bitmapFor(StudioShotComposition.mediaNodes(app.project)[0]).toDataURL());
      return createHash('sha256').update(uri).digest('hex');
    };
    const first=await seek(0);
    const later=await seek(200);
    assert.notEqual(first,later);
    assert.equal(await seek(239),later);
    await page.locator('#cs-timeline-scrubber').evaluate(control=>{
      for(const frame of [123,11,200,50,0]){
        control.value=frame;
        control.dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
    assert.equal(await seek(0),first);
    reports.scrub=['first frame','backward seek','rapid direction change','last frame held for shorter clip','source audio explicitly silent'];
    if(process.env.PHASE07_TEST_VFR){
      await file.setInputFiles(process.env.PHASE07_TEST_VFR);
      await status.getByText(path.basename(process.env.PHASE07_TEST_VFR),{exact:false}).waitFor();
      const start=await seek(0), end=await seek(165);
      assert.notEqual(start,end);
      assert.equal(await seek(0),start);
      reports.vfr=['first sample','forward VFR sample','repeat first sample'];
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(reports,null,2));
    if(process.env.PHASE07_OUTPUT) await fs.writeFile(path.join(process.env.PHASE07_OUTPUT,'media-security.json'),JSON.stringify(reports,null,2));
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
