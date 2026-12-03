const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs/promises');
const { createHash } = require('node:crypto');

async function main() {
  const landscape=process.env.PHASE07_LANDSCAPE || 'tests/creative-studio/fixtures/external_input_video.mp4';
  const portrait=process.env.PHASE07_PORTRAIT;
  const output=process.env.PHASE07_OUTPUT || '/tmp/phase07-v3';
  assert(portrait,'Provide a portrait footage fixture with PHASE07_PORTRAIT');
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});
    await page.goto('http://localhost:3000/creative-studio/');
    await page.waitForFunction(()=>app?.initialized);
    for(const [label,asset] of [['Landscape source',landscape],['Portrait source',portrait]]){
      await page.locator('#cs-shot-gallery-open').click();
      await page.locator('[data-intent=feature]').click();
      const edit=page.locator('#cs-shot-gallery-editor');
      await edit.locator('[data-field=title]').fill(label);
      await edit.locator('[data-slot]').first().setInputFiles(asset);
      await edit.locator('fieldset > span[role=status]').first().getByText(path.basename(asset),{exact:false}).waitFor();
      const rights=edit.getByLabel('License identifier',{exact:true});
      await rights.fill('Original local QA fixture');
      await rights.blur();
      await edit.getByLabel('I own publishing rights to this media',{exact:true}).check();
      await edit.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();
      await edit.getByText('Media treatment',{exact:true}).first().click();
      await edit.getByLabel('Device frame').first().selectOption(label.startsWith('Landscape')?'browser':'phone');
      await edit.getByLabel('Fit',{exact:true}).first().selectOption('cover');
      await edit.getByLabel('Color treatment',{exact:true}).first().selectOption('duotone');
      await page.locator('#cs-shot-duration').fill('90');
      await page.locator('#cs-shot-duration').blur();
    }
    const transition=page.locator('#cs-transition-editor');
    if (!(await transition.evaluate(el=>el.open))) await transition.locator(':scope > summary').click();
    await page.locator('#cs-transition-type').selectOption('fade');
    const join=await page.evaluate(()=>app.project.transitions[0]);
    assert.equal(join.type,'fade');
    const sample=await page.evaluate(()=>app.project.shots[1].startFrame+8);
    async function capture(frame){
      await page.locator('#cs-timeline-scrubber').evaluate((el,frame)=>{
        el.value=frame;el.dispatchEvent(new Event('input',{bubbles:true}));
      },frame);
      await page.waitForFunction(frame=>app.currentFrame===frame && !app.pendingMediaPreview,frame);
      const {preview,sources}=await page.evaluate(()=>{
        const preview=document.querySelector('#cs-canvas').toDataURL();
        const sources=StudioShotComposition.mediaNodes(app.project).filter(node=>node.requiredMedia)
          .map(node=>StudioShotComposition.bitmapFor(node).toDataURL());
        return {preview,sources};
      });
      return {preview,hashes:sources.map(uri=>createHash('sha256').update(uri).digest('hex'))};
    }
    const left=await capture(sample-4);
    const target=await capture(sample);
    const right=await capture(sample+4);
    const returned=await capture(sample);
    assert.deepEqual(target.hashes,returned.hashes);
    assert(target.preview===returned.preview,'Overlap preview should match after a reverse seek');
    assert.notEqual(left.hashes[0],target.hashes[0]);
    assert.notEqual(right.hashes[1],target.hashes[1]);
    await fs.writeFile(path.join(output,'overlap-preview.png'),Buffer.from(target.preview.split(',')[1],'base64'));
    const download=Promise.race([
      page.waitForEvent('download',{timeout:180000}),
      page.waitForEvent('dialog',{timeout:180000}).then(async dialog=>{
        const message=dialog.message();
        await dialog.dismiss();
        throw new Error('Overlap export rejected: '+message);
      }),
    ]);
    await page.locator('#cs-btn-export-video').click();
    await (await download).saveAs(path.join(output,'two-source-overlap.webm'));
    const result={join,sample,returnedExactly:true,independentSourcesChanged:true,resolutions:await page.evaluate(()=>app.project.assets.map(a=>[a.width,a.height]))};
    await fs.writeFile(path.join(output,'video-overlap.json'),JSON.stringify(result,null,2));
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
