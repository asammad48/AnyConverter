const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';
const root=path.resolve(process.argv[2]);

function browserRss() {
  const processes=execFileSync('ps',['-eo','pid=,ppid=,rss=,comm='],{encoding:'utf8'}).trim().split('\n')
    .map(line=>line.trim().split(/\s+/));
  const family=new Set([process.pid]);
  for (let changed=true;changed;) {
    changed=false;
    for (const [id,parent] of processes) if (family.has(Number(parent))&&!family.has(Number(id))) {
      family.add(Number(id));changed=true;
    }
  }
  return processes.reduce((sum,[id,,rss,name])=>family.has(Number(id))&&name.startsWith('chromium')?sum+Number(rss):sum,0);
}
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  const results={hardware:execFileSync('lscpu',{encoding:'utf8'}).split('\n').find(line=>line.startsWith('Model name:')),
    cpuQuota:(await fs.readFile('/sys/fs/cgroup/cpu.max','utf8')).trim(),memoryLimit:(await fs.readFile('/sys/fs/cgroup/memory.max','utf8')).trim(),
    preview:[],repeat:[]};
  try{
    for(const aspect of ['16x9','9x16','1x1']){
      const page=await browser.newPage({viewport:{width:1440,height:1000}});
      const start=performance.now();
      await page.goto(origin+'/creative-studio/',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>app?.initialized);
      const readyMs=performance.now()-start;
      const opening=performance.now();
      await page.locator('#cs-file-input').setInputFiles(path.join(root,'production','solar-'+aspect+'.acstudio'));
      await page.waitForFunction(()=>app.lastOpenedUnpack&&app.totalFrames===1500);
      const openMs=performance.now()-opening;
      const timing=await page.evaluate(()=>{
        const durations=[];
        for(let i=0;i<72;i++){
          const frame=(i*113+19)%1500;
          const start=performance.now();
          app.seekFrame(frame,{preserveShot:true});
          if(i>=12) durations.push(performance.now()-start);
        }
        durations.sort((a,b)=>a-b);
        return {count:durations.length,medianMs:durations[30],p95Ms:durations[56],maxMs:durations.at(-1)};
      });
      results.preview.push({aspect,readyMs,openMs,...timing,browserRssKiB:browserRss()});
      if(aspect==='16x9'){
        for(let i=0;i<2;i++){
          const before=browserRss(), begin=performance.now();
          let peak=before;
          const polling=setInterval(()=>{peak=Math.max(peak,browserRss());},500);
          try{
            const result=await page.evaluate(async()=>{
              const report=await app.exportVideo({durationSeconds:4,silent:true});
              return {bytes:report.blob.size,frameAccurate:report.frameAccurate,mimeType:report.mimeType};
            });
            assert.ok(result.bytes>0&&result.frameAccurate);
            results.repeat.push({elapsedMs:performance.now()-begin,beforeRssKiB:before,peakRssKiB:peak,afterRssKiB:browserRss(),...result});
          }finally{clearInterval(polling);}
        }
      }
      await page.close();
    }
    results.afterContextsRssKiB=browserRss();
    await fs.writeFile(path.join(root,'verification/benchmark.json'),JSON.stringify(results,null,2)+'\n');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
