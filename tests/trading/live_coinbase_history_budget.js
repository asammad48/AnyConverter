/* Phase 01 independent QA: LIVE check of the Maximum history preset (no mocks). Needs api.exchange.coinbase.com and a static server on BASE_URL; run with NODE_USE_ENV_PROXY=1 behind a proxy. */
const pw=require('playwright');(async()=>{const proxy=process.env.HTTPS_PROXY;const b=require('./lib_enable_live.js')(await pw.chromium.launch(proxy?{proxy:{server:proxy,bypass:'localhost,127.0.0.1'}}:{}));const p=await b.newPage();const st={};const errs=[];p.on('pageerror',e=>errs.push(e.message));
p.on('requestfinished',async r=>{if(/coinbase/.test(r.url())){const s=(await r.response()).status();st[s]=(st[s]||0)+1;}});
await p.route(/googletag|clarity|googlesyndication/,r=>r.abort());await p.goto((process.env.BASE_URL||'http://127.0.0.1:8765')+'/trading-studio/');await p.waitForSelector('#tis-watch-list button');
await p.selectOption('#tis-history','maximum');const t0=Date.now();await p.click('#tis-watch-list button:has-text("BTC-USD")');
await p.waitForFunction(()=>document.querySelector('#tis-inspector-body .tis-lbl')||/error|limit/i.test(document.getElementById('tis-state').textContent),null,{timeout:120000});
const ms=Date.now()-t0;await p.click('#tab-data');await p.waitForTimeout(300);const d=(await p.textContent('#tis-tabpanel')).replace(/\s+/g,' ');
console.log('load ms',ms,'statuses',JSON.stringify(st),'errors',errs.length);console.log((d.match(/History budget.{0,170}/)||[''])[0]);console.log((d.match(/Coverage of 1h bars.{0,60}/)||[''])[0]);await b.close();})();
