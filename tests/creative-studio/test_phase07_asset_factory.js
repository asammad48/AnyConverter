const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs/promises');
const path = require('node:path');
const catalog = require('../../assets/js/creative-studio/visual/assets/procedural-catalog');

assert.equal(new Set(catalog.entries.map(item => item.id)).size, catalog.entries.length);
assert.ok(catalog.entries.length >= 25);
for (const id of ['workflow','organization','orbit','firewall','table']) assert.ok(catalog.get(id)?.parameter);
assert.equal(catalog.valid({ id: 'workflow', version: 1, count: 500 }), false);

async function main() {
  const proxyServer = process.env.PHASE07_BROWSER_PROXY;
  const proxy = proxyServer ? { server:proxyServer, bypass:'localhost,127.0.0.1' } : undefined;
  const browser = await chromium.launch({ proxy, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox', ...(process.env.PHASE07_PROXY_CA_SPKI ? ['--ignore-certificate-errors-spki-list=' + process.env.PHASE07_PROXY_CA_SPKI] : [])] });
  const output = process.env.PHASE07_OUTPUT || '/tmp/phase07-v3';
  await fs.mkdir(output, { recursive:true });
  try {
    const context = await browser.newContext({ viewport:{ width:1440, height:960 }, acceptDownloads:true });
    await context.tracing.start({ snapshots:true });
    const page = await context.newPage();
    const errors = [];
    const requests = [];
    page.on('requestfailed', request => { if (request.url().startsWith('https://api.iconify.design/')) requests.push(request.failure()?.errorText); });
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto((process.env.PHASE07_ORIGIN || 'http://localhost:3000') + '/creative-studio/');
    await page.waitForFunction(()=>window.app?.initialized);
    await context.setOffline(true);
    const concepts = ['password safety and verification', 'organization workflow delivery', 'data table chart filter'];
    const suggestions = [];
    const scenes = [
      ['feature','One breach can unlock many accounts','Padlock',['Reusing a password connects your accounts','Break that connection at the source'],'A stolen password can be tried on other sites.'],
      ['before','Give every account a different key','Key',['BEFORE','AFTER','One password everywhere','A unique passphrase for each'],'A password manager can create and store them.'],
      ['product','Add a second sign-in factor','Two factors',[],'Use a passkey or authenticator when available.'],
      ['diagram','Keep a recovery route','',['Account recovery','Backup codes offline','Trusted recovery email'],'Keep recovery codes somewhere you can reach safely.'],
      ['cta','Start with your email','',['Update its password and sign-in settings'],'Secure the account that resets your other passwords.']
    ];
    for (const [i,[intent,title,icon,copy,caption]] of scenes.entries()) {
      await page.locator('#cs-shot-gallery-open').click();
      await page.locator('[data-intent='+intent+']').click();
      const panel = page.locator('#cs-shot-gallery-editor');
      await panel.locator('[data-field=title]').fill(title);
      await panel.locator('[data-field=caption]').fill(caption);
      const keys = {feature:['item0','item1'],before:['label0','label1','item0','item1'],
        diagram:['item0','item1','item2'],cta:['action']}[intent] || [];
      for (const [index,key] of keys.entries()) await panel.locator('[data-field='+key+']').fill(copy[index]);
      await page.locator('#cs-shot-duration').fill('108');
      await page.locator('#cs-shot-duration').blur();
      if (!icon) continue;
      for (const [slot,name] of (intent==='before'?[[0,'Network'],[1,'Key']]:[[0,icon]])) {
        await panel.getByRole('button',{name:'Assets',exact:true}).nth(slot).click();
        const tray=page.getByRole('dialog',{name:'Assets'});
        const query=tray.getByRole('searchbox');
        if(i===0) for(const concept of concepts){
          await query.fill(concept);
          suggestions.push({concept,matches:await tray.locator('article h3').allTextContents()});
        }
        await tray.getByRole('button',{name:'Built-in',exact:true}).first().click();
        await query.fill('');
        await tray.locator('article').filter({has:page.getByRole('heading',{name,exact:true})})
          .getByRole('button',{name:'Insert',exact:true}).click();
        await tray.waitFor({state:'detached'});
      }
    }
    assert.equal(await page.evaluate(()=>app.totalFrames),540);
    async function save(selector,name) {
      const download=page.waitForEvent('download',{timeout:90000});
      await page.locator(selector).click();
      await (await download).saveAs(path.join(output,name));
    }
    await save('#cs-btn-save-project','password-safety.acstudio');
    await save('#cs-btn-export-video','password-safety.webm');
    await page.locator('#cs-file-input').setInputFiles(path.join(output,'password-safety.acstudio'));
    await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
    assert.equal(await page.evaluate(()=>new Set(app.project.shots.map(shot=>shot.customData.gallery.intent)).size===5),true);
    await page.screenshot({path:path.join(output,'offline-editor.png')});
    await context.setOffline(false);
    const panel = page.locator('#cs-shot-gallery-editor');
    if (!(await panel.evaluate(el=>el.open))) await panel.locator(':scope > summary').click();
    await panel.getByRole('button',{name:'Assets',exact:true}).first().click();
    const dialog=page.getByRole('dialog',{name:'Assets'});
    await dialog.getByRole('button',{name:'Find online',exact:true}).first().click();
    await dialog.getByRole('searchbox').fill('lock');
    const find = dialog.getByRole('button',{name:'Search Iconify'});
    const status = dialog.getByRole('status');
    const negative = {};
    const endpoint = 'https://api.iconify.design/search?**';
    for (const [mode, reason] of [['rate','Provider rate limit'],['cors','Provider unavailable'],['malformed','Provider data was invalid']]) {
      await page.route(endpoint, route => {
        if (mode === 'cors') return route.abort('blockedbyresponse');
        return route.fulfill({
          status:mode==='rate'?429:200,
          headers:{'access-control-allow-origin':'*','content-type':'application/json'},
          body:mode==='rate'?'{}':'{"icons":["untrusted:invalid"],"total":1}'
        });
      });
      await find.click();
      await status.getByText(reason,{exact:false}).waitFor();
      negative[mode]=await status.textContent();
      await page.unroute(endpoint);
    }
    let release;
    let requested;
    const waiting = new Promise(resolve=>{ requested=resolve; });
    const held = new Promise(resolve=>{ release=resolve; });
    await page.route(endpoint, async route=>{
      requested();
      await held;
      await route.abort().catch(()=>{});
    });
    await find.click();
    await waiting;
    await dialog.getByRole('button',{name:'Cancel request'}).click();
    release();
    await page.unroute(endpoint);
    assert.equal(await status.textContent(),'');
    negative.cancelled=true;
    await context.setOffline(true);
    await find.click();
    await status.getByText('You are offline',{exact:false}).waitFor();
    negative.offline=await status.textContent();
    await context.setOffline(false);
    await find.click();
    let provider;
    try {
      const card=dialog.locator('article').first();
      await card.waitFor({timeout:15000});
      const initial = await card.locator('h3').textContent();
      const next = dialog.getByRole('button',{name:'Next',exact:true});
      await next.click();
      await card.waitFor({timeout:15000});
      assert.notEqual(await card.locator('h3').textContent(), initial);
      await dialog.getByRole('button',{name:'Previous',exact:true}).click();
      await card.waitFor({timeout:15000});
      assert.equal(await card.locator('h3').textContent(), initial);
      await card.getByRole('button',{name:'Preview selected icon'}).click();
      await card.locator('canvas').waitFor({timeout:15000});
      await card.getByRole('checkbox').check();
      await card.getByRole('button',{name:'Insert',exact:true}).click();
      await dialog.waitFor({state:'detached',timeout:15000});
      provider=await page.evaluate(()=>app.project.assets.find(asset=>asset.extractionMethod==='iconify-selected'));
      assert(provider?.id.startsWith('sha256:'));
      await page.waitForFunction(async id => (await StudioAssetRegistry.records()).some(record=>
        record.id===id && record.thumbnail?.size>0 && record.bytes.byteLength>0),provider.id);
      provider.cache=await page.evaluate(()=>StudioAssetRegistry.usage());
      await context.setOffline(true);
      await save('#cs-btn-save-project','selected-icon.acstudio');
      await save('#cs-btn-export-video','selected-icon.webm');
      await page.locator('#cs-file-input').setInputFiles(path.join(output,'selected-icon.acstudio'));
      await page.waitForFunction(id=>app.lastOpenedUnpack?.assets.has(id) &&
        StudioShotComposition.mediaNodes(app.project).some(node=>node.assetId===id && StudioShotComposition.hasImage(node)),provider.id);
    } catch (error) {
      provider={error:error.message, status:await dialog.getByRole('status').textContent().catch(()=>null)};
    }
    let curated;
    if (!provider.error) {
      await context.setOffline(false);
      const curatedPanel = page.locator('#cs-shot-gallery-editor');
      if (!(await curatedPanel.evaluate(el=>el.open))) await curatedPanel.locator(':scope > summary').click();
      await curatedPanel.getByRole('button',{name:'Assets',exact:true}).first().click();
      const tray = page.getByRole('dialog',{name:'Assets'});
      await tray.getByRole('button',{name:'Built-in',exact:true}).first().click();
      await tray.getByRole('searchbox').fill('sand dunes');
      await tray.locator('article').filter({has:page.getByRole('heading',{name:'Sand dunes',exact:true})}).getByRole('button',{name:'Insert'}).click();
      await tray.waitFor({state:'detached'});
      curated=await page.evaluate(()=>app.project.assets.find(record=>record.extractionMethod==='curated'));
      assert(curated?.id==='sha256:dadd1f9b8205d41badb3adee747099d1f0cbdddc98e2c79a0fd76d1c0f73601b');
    }
    await fs.writeFile(path.join(output,'journey.json'),JSON.stringify({suggestions,provider,curated,negative,errors,requests},null,2));
    await context.tracing.stop({ path:path.join(output,'asset-factory-trace.zip') });
    assert.deepEqual(errors,[]);
    assert(!provider.error, provider.error);
  } finally { await browser.close(); }
}

main().catch(error=>{ console.error(error); process.exitCode=1; });
