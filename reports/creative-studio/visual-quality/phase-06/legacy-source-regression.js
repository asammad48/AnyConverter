const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const result = {};
const root = 'reports/creative-studio/visual-quality/phase-06/evidence';
async function canvasAt(page, frame) {
  return page.evaluate(frame => {
    const input = document.getElementById('cs-timeline-scrubber');
    input.value = frame;
    input.dispatchEvent(new Event('input', { bubbles:true }));
    return document.getElementById('cs-canvas').toDataURL();
  }, frame);
}
async function load(page, direction, port) {
  await page.goto('http://localhost:' + port + '/creative-studio/', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => app?.initialized);
  await page.locator('#cs-direction-select').selectOption(direction);
  await page.evaluate(async () => {
    await StudioFonts.prepare();
    if (app.hasParrotMotion()) await StudioPuppet.prepare(app.assetBlobs.get(StudioPuppet.asset.id));
    await app.transitionEditor.restore();
  });
}
(async () => {
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  const settings={viewport:{width:1440,height:960},acceptDownloads:true};
  const baseline=await browser.newPage(settings);
  const current=await browser.newPage(settings);
  for(const [direction,frames] of [
    ['cinematic-saas',[20,180,260,399,580,710]],
    ['character-comedy',[20,100,165,245]],
    ['minimal-suspense',[10,102,164,245]],
    ['motion-showreel',[45,120,190,270,320,380,475,540]],
    ['transition-story',[5,15,70,105,109,117,129,202,298,450,690,810]]
  ]) {
    await load(baseline,direction,3001);
    await load(current,direction,3000);
    for(const frame of frames) assert.equal(await canvasAt(current,frame),await canvasAt(baseline,frame),direction+' frame '+frame);
    result[direction]={frames, pixelIdentical:true};
  }
  const archive=baseline.waitForEvent('download');
  await baseline.locator('#cs-btn-save-project').click();
  const archivePath='/tmp/phase05-pinned-recovery.acstudio';
  await (await archive).saveAs(archivePath);
  const isolated=await browser.newPage(settings);
  await isolated.goto('http://localhost:3000/creative-studio/',{waitUntil:'domcontentloaded'});
  await isolated.waitForFunction(() => app?.initialized);
  await isolated.locator('#cs-file-input').setInputFiles(archivePath);
  await isolated.waitForFunction(() => app.project.visualDirection === 'transition-story' && document.getElementById('cs-direction-select').value === 'transition-story');
  await isolated.evaluate(async () => {
    await StudioPuppet.prepare(app.assetBlobs.get(StudioPuppet.asset.id));
    await app.transitionEditor.restore();
  });
  const recoveredFrames=[20,105,117,450,810];
  for(const frame of recoveredFrames) assert.equal(await canvasAt(isolated,frame),await canvasAt(baseline,frame),'reopened '+frame);
  result.pinnedPhase05Archive={frames:recoveredFrames, pixelIdentical:true, recoveredAudio:await isolated.evaluate(() => app.project.audioClips.map(({clipId,startSample,durationSamples})=>({clipId,startSample,durationSamples})))};
  await fs.writeFile(root+'/legacy-source-regression.json',JSON.stringify(result,null,2));
  console.log('34 pinned-source preview samples and five archive recovery frames match.');
  await browser.close();
})().catch(err=>{console.error(err.message.slice(0,1000));process.exit(1)});
