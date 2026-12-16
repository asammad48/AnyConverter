const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium,firefox,webkit}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';
const engines=[
  ['chromium',chromium,{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}],
  ['firefox',firefox,{env:{...process.env,MOZ_DISABLE_CONTENT_SANDBOX:'1'},firefoxUserPrefs:{'security.sandbox.content.level':0}}],
  ['webkit',webkit,process.env.PHASE08_WEBKIT_PATH?{executablePath:process.env.PHASE08_WEBKIT_PATH}:{}]
];
const locales=[
  {id:'en',route:'/creative-studio/',merge:'Merge',step:'Step label 1',source:'Source node',remove:'Remove relationship 1',longLabel:'Electrical supply for the temperature monitoring and control equipment'},
  {id:'es',route:'/es/creative-studio/',merge:'Convergencia',step:'Etiqueta del paso 1',source:'Nodo de origen',remove:'Eliminar relación 1',longLabel:'Alimentación eléctrica del equipo de supervisión y control de la temperatura'},
  {id:'da',route:'/da/creative-studio/',merge:'Sammenløb',step:'Trinlabel 1',source:'Kildenode',remove:'Fjern relation 1',longLabel:'Strømforsyning til temperaturmåling og styringsenhederne for produktionsområdet'}
];
const viewports=[{width:1440,height:1000},{width:768,height:1024},{width:375,height:812}];
(async()=>{
  const results=[];
  for(const [engine,launcher,options] of engines){
    const browser=await launcher.launch(options);
    try{
      for(const locale of locales) for(const viewport of viewports){
        const page=await browser.newPage({viewport,reducedMotion:'reduce'});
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
          assert.equal(row.mergeLabel,locale.merge);
          const step=detail.getByRole('textbox',{name:locale.step,exact:true});
          const source=detail.getByRole('combobox',{name:locale.source,exact:true}).first();
          await step.focus();
          const outline=await step.evaluate(element=>getComputedStyle(element).outlineStyle);
          assert.equal(outline,'solid');
          await step.press('End');
          await step.press('Shift+Home');
          await page.keyboard.insertText(locale.longLabel);
          assert.equal(await source.locator('option').first().textContent(),'1. '+locale.longLabel);
          assert.ok(await detail.getByRole('button',{name:locale.remove,exact:true}).isVisible());
          await source.scrollIntoViewIfNeeded();
          const sourceBox=await source.boundingBox();
          assert.ok(sourceBox.x>=0 && sourceBox.x+sourceBox.width<=viewport.width);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
          const reduced=detail.locator('[data-diagram-reduced-motion]');
          assert.ok(await reduced.isChecked());
          await reduced.focus();
          await reduced.press('Space');
          assert.equal(await page.evaluate(()=>app.motionEditor.reduced),false);
          assert.equal(await page.locator('#cs-motion-reduced').isChecked(),false);
          if (viewport.width<=1024) {
            const launcher=page.locator('#cs-btn-mobile-inspector');
            assert.equal(await launcher.getAttribute('aria-expanded'),'true');
            await reduced.press('Escape');
            assert.equal(await launcher.getAttribute('aria-expanded'),'false');
            assert.ok(await launcher.evaluate(element=>document.activeElement===element));
            await launcher.press('Enter');
            assert.equal(await launcher.getAttribute('aria-expanded'),'true');
            assert.ok(await page.locator('#cs-btn-close-inspector').evaluate(element=>document.activeElement===element));
            row.inspectorKeyboardFocus=true;
          }
          row.focusOutline=outline;
          row.namedDiagramControls=true;
          row.longEndpointLabelFits=true;
          row.reducedMotionSync=true;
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
