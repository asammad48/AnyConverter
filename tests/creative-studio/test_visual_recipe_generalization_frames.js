'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');

async function main() {
  const [input,output]=process.argv.slice(2);
  const {initialBriefs}=JSON.parse(await fs.readFile(input,'utf8'));
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const page=await browser.newPage();
    await page.goto((process.env.PHASE09_ORIGIN || 'http://127.0.0.1:3031')+'/creative-studio/');
    await page.waitForFunction(()=>app?.initialized);
    for (let i=0;i<initialBriefs.length;i++) {
      const row=initialBriefs[i];
      if (!row.compiled) continue;
      const results=await page.evaluate(brief=>{
        const recipe=StudioVisualRecipe.generate(brief);
        const {project}=StudioVisualRecipe.compile(recipe);
        const canvas=document.createElement('canvas');
        canvas.width=640;
        canvas.height=360;
        const context=canvas.getContext('2d');
        const previews=project.shots.map(shot=>{
          const frame=shot.startFrame+Math.floor(shot.durationFrames*.75);
          CreativeDirector.renderFrame(context,project,frame,project.totalFrames,640,360);
          return canvas.toDataURL('image/png').split(',')[1];
        });
        return {previews,recipe};
      },row.brief);
      assert.deepEqual(results.recipe,row.recipe);
      for (let j=0;j<results.previews.length;j++) {
        await fs.writeFile(path.join(output,`brief-${String(i+1).padStart(2,'0')}-shot-${j+1}.png`),Buffer.from(results.previews[j],'base64'));
      }
    }
  } finally { await browser.close(); }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });
