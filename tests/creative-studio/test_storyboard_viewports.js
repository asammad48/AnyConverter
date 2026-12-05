'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, firefox, webkit } = require('playwright-core');
const origin = process.env.PHASE09_ORIGIN || 'http://127.0.0.1:3000';
const engines = [
  ['chromium',chromium,{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}],
  ['firefox',firefox,{env:{...process.env,MOZ_DISABLE_CONTENT_SANDBOX:'1'},firefoxUserPrefs:{'security.sandbox.content.level':0}}],
  ['webkit',webkit,process.env.PHASE08_WEBKIT_PATH ? {executablePath:process.env.PHASE08_WEBKIT_PATH} : {}]
];
const variants = [['en','',1440,900],['es','es/',768,1024],['da','da/',375,812]];
const open = { en:'Storyboard',es:'Guion gráfico',da:'Storyboard' };
const apply = { en:'Replace timeline with storyboard',es:'Sustituir línea de tiempo',da:'Erstat tidslinje med storyboard' };
const restore = { en:'Restore previous timeline',es:'Restaurar línea de tiempo anterior',da:'Gendan forrige tidslinje' };
const earlier = { en:'Move earlier',es:'Mover antes',da:'Flyt tidligere' };

async function study(browser,engine,[locale,prefix,width,height]) {
  const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  const row={engine,locale,width,height,browser:browser.version(),errors:[]};
  page.on('pageerror',error=>row.errors.push(error.message));
  try {
    await page.goto(`${origin}/${prefix}creative-studio/`);
    await page.waitForFunction(()=>app?.initialized);
    const start=performance.now();
    const launcher=page.getByRole('button',{name:open[locale],exact:true});
    await launcher.focus();
    await launcher.press('Enter');
    const dialog=page.getByRole('dialog',{name:open[locale]});
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(el=>el.open && el.getBoundingClientRect().width<=innerWidth));
    assert.ok(await page.evaluate(()=>app.motionEditor.reduced));
    for (const [key,value] of Object.entries({
      topic:'Authored topic',purpose:'Shared outcome',audience:'Creators',
      facts:'The first step\nThe second step\nThe third step'
    })) await dialog.locator(`[name="${key}"]`).fill(value);
    await dialog.locator('[name="aspect"]').selectOption(width<600?'9:16':width<1000?'1:1':'16:9');
    await dialog.locator('button[type=submit]').click();
    await dialog.locator('.cs-storyboard-shot').first().waitFor();
    assert.equal(await dialog.locator('canvas').count(),6);
    row.generateAndPreviewMs=performance.now()-start;
    await dialog.locator('.cs-storyboard-shot').nth(1).getByRole('button',{name:earlier[locale]}).click();
    assert.equal(await dialog.locator('.cs-storyboard-shot').first().getAttribute('data-shot'),'shot-2');
    const end=performance.now();
    await dialog.getByRole('button',{name:apply[locale],exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    row.applyMs=performance.now()-end;
    assert.deepEqual(await page.evaluate(()=>[app.totalFrames,app.project.title,app.project.locale]),[1350,'Authored topic',locale]);
    assert.ok(await launcher.evaluate(button=>document.activeElement===button));
    await page.evaluate(()=>{
      app.selectShot(0);
      app.updateActiveShot('headline','Native edit after compilation');
    });
    assert.equal(await page.evaluate(()=>StudioVisualRecipe.fromProject(app.project).shots[0].payload.content.title),'Native edit after compilation');
    await launcher.press('Enter');
    await dialog.getByRole('button',{name:restore[locale],exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>app.project.visualRecipe),undefined);
    assert.deepEqual(row.errors,[]);
    row.pass=true;
  } catch (error) {
    row.pass=false;
    row.failure=error.message;
  } finally {
    await page.close();
  }
  return row;
}

(async()=>{
  const rows=[];
  for (const [name,launcher,options] of engines) {
    let browser;
    try {
      browser=await launcher.launch(options);
      for (const variant of variants) rows.push(await study(browser,name,variant));
    } catch (error) {
      rows.push({engine:name,pass:false,failure:error.message});
    } finally {
      await browser?.close();
    }
    await fs.writeFile(process.argv[2],JSON.stringify(rows,null,2));
    console.log(name,rows.filter(row=>row.engine===name&&row.pass).length);
  }
  if (rows.length!==9 || rows.some(row=>!row.pass)) process.exitCode=1;
})().catch(error=>{ console.error(error);process.exitCode=1; });
