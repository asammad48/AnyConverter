'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const origin = process.env.STUDIO_ORIGIN || 'http://localhost:3000';
const output = process.env.STUDIO_FOCUS_OUTPUT || '/tmp/studio-focus-track';

async function seek(page,frame) {
  await page.locator('#cs-timeline-scrubber').evaluate((input,value)=>{
    input.value = value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
  },frame);
  return page.locator('#cs-canvas').evaluate(canvas=>canvas.toDataURL());
}

async function countSwatches(page) {
  return page.locator('#cs-canvas').evaluate(canvas=>{
    const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let red = 0, green = 0;
    for (let index=0;index<pixels.length;index+=4) {
      const [r,g,b] = pixels.subarray(index,index+3);
      if (r>220 && g<75 && b<70) red++;
      if (r<75 && g>210 && b<125) green++;
    }
    return {red,green};
  });
}

async function download(page,selector,filename) {
  const [save] = await Promise.all([page.waitForEvent('download',{timeout:180000}),page.locator(selector).click()]);
  const file = path.join(output,filename);
  await save.saveAs(file);
  assert.equal(await save.failure(),null);
  return file;
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(origin+'/creative-studio/');
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const panel = page.locator('#cs-shot-gallery-editor');
    await panel.locator('[data-slot]').first().setInputFiles({
      name:'focus-fixture.svg',mimeType:'image/svg+xml',
      buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="720" height="120"><path fill="#fc3924" d="M0 0h360v120H0z"/><path fill="#22e560" d="M360 0h360v120H360z"/></svg>')
    });
    await panel.getByText('focus-fixture.svg',{exact:false}).first().waitFor();
    await panel.getByLabel('I own publishing rights to this media',{exact:true}).check();
    await panel.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();

    await page.locator('#cs-storyboard-open').click();
    const editor = page.locator('#cs-storyboard');
    await editor.getByRole('button',{name:'Add shot',exact:true}).click();
    await editor.getByRole('combobox',{name:'Purpose in the story'}).selectOption('demonstration');
    await editor.getByRole('combobox',{name:'Composition',exact:true}).selectOption('feature');
    await editor.getByRole('combobox',{name:'Local media'}).first().selectOption({label:'focus-fixture.svg'});
    await editor.getByRole('combobox',{name:'Storyboard format'}).selectOption('9:16');
    await editor.getByText('Layout for 9:16',{exact:true}).click();
    await editor.getByRole('textbox',{name:'Focus points by frame'}).fill('0 | 0 | 50\n180 | 100 | 50');
    await editor.getByRole('button',{name:'Apply focus points'}).click();
    await editor.getByRole('button',{name:'Replace timeline with storyboard'}).click();
    await editor.waitFor({state:'hidden'});
    await page.waitForFunction(()=>app.project.shots[0].customData.aspectLayout?.focalTrack?.length===2);

    const first = await seek(page,60);
    const left = await countSwatches(page);
    const last = await seek(page,180);
    const right = await countSwatches(page);
    assert.ok(left.red>10000 && left.red>left.green,JSON.stringify(left));
    assert.ok(right.green>10000 && right.green>right.red,JSON.stringify(right));
    assert.equal(await seek(page,60),first);
    await fs.writeFile(path.join(output,'focus-first-preview.png'),Buffer.from(first.split(',')[1],'base64'));
    await fs.writeFile(path.join(output,'focus-end-preview.png'),Buffer.from(last.split(',')[1],'base64'));
    const archive = await download(page,'#cs-btn-save-project','focus-track.acstudio');
    const context = await browser.newContext({viewport:{width:1440,height:900}});
    const reopened = await context.newPage();
    await reopened.goto(origin+'/creative-studio/');
    await reopened.waitForFunction(()=>window.app);
    await context.setOffline(true);
    await reopened.locator('#cs-file-input').setInputFiles(archive);
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots[0].customData.aspectLayout?.focalTrack?.length===2);
    assert.equal(await seek(reopened,180),last);
    console.log('PASS aspect-specific media focus path and exact offline frame recovery');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
