'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright-core');

const origin = process.env.STUDIO_ORIGIN || 'http://localhost:3000';
const output = process.env.STUDIO_NARRATION_OUTPUT || '/tmp/studio-narration';

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',
    args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  try {
    const context = await browser.newContext({viewport:{width:1440,height:900}});
    const page = await context.newPage();
    await page.addInitScript(()=>{
      window.openedAudioStreams = [];
      const getMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async options=>{
        const stream = await getMedia(options);
        window.openedAudioStreams.push(stream);
        return stream;
      };
    });
    await page.goto(origin+'/creative-studio/');
    await page.locator('#cs-storyboard-open').click();
    const editor = page.locator('#cs-storyboard');
    await editor.getByRole('button',{name:'Add shot',exact:true}).click();
    const duration = editor.getByLabel('Duration in frames');
    await duration.fill('90');
    await duration.press('Tab');
    await editor.getByText('VisualRecipe JSON',{exact:true}).click();
    const record = editor.getByRole('button',{name:'Record local narration'});
    assert.equal(await record.isDisabled(),true);
    await editor.getByRole('checkbox',{name:'I own the rights to the selected audio'}).check();
    await record.click();
    const discard = editor.getByRole('button',{name:'Discard recording'});
    await discard.click();
    await page.waitForFunction(()=>openedAudioStreams.length===1 &&
      openedAudioStreams[0].getTracks().every(track=>track.readyState==='ended'));
    await record.click();
    const stop = editor.getByRole('button',{name:'Stop and keep recording'});
    await stop.waitFor();
    await page.waitForTimeout(1550);
    await stop.click();
    const audio = editor.getByRole('combobox',{name:'Audio file',exact:true});
    await audio.getByRole('option',{name:'Recorded narration.wav'}).waitFor({state:'attached'});
    await audio.selectOption({label:'Recorded narration.wav'});
    assert.equal(await editor.getByRole('combobox',{name:'Audio role'}).inputValue(),'narration');
    await editor.getByRole('button',{name:'Add audio clip',exact:true}).click();
    await editor.getByRole('button',{name:'Replace timeline with storyboard'}).click();
    await editor.waitFor({state:'hidden'});
    await page.waitForFunction(()=>app.project.audioClips?.length===1);
    const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#cs-btn-save-project').click()]);
    const archive = path.join(output,'recorded-narration.acstudio');
    await download.saveAs(archive);

    const fresh = await browser.newContext();
    const reopened = await fresh.newPage();
    await reopened.goto(origin+'/creative-studio/');
    await reopened.waitForFunction(()=>window.app);
    await fresh.setOffline(true);
    await reopened.locator('#cs-file-input').setInputFiles(archive);
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.audioClips?.length===1);
    const result = await reopened.evaluate(()=>{
      const [clip] = app.project.audioClips;
      return {role:clip.role,length:clip.pcmData.length,nonzero:clip.pcmData.some(sample=>sample!==0)};
    });
    assert.deepEqual(result,{role:'narration',length:48000,nonzero:true});
    const [exported] = await Promise.all([
      reopened.waitForEvent('download',{timeout:180000}),reopened.locator('#cs-btn-export-video').click()
    ]);
    await exported.saveAs(path.join(output,'recorded-narration-offline.webm'));
    console.log('PASS local microphone capture, discarding stops the stream, offline narration recovery and re-export');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
