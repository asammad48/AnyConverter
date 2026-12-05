'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(require('node:path').join(process.cwd(),'node_modules/playwright-core'));
(async () => {
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:375,height:812}});
    await page.goto((process.env.PHASE09_ORIGIN || 'http://127.0.0.1:3033')+'/creative-studio/');
    await page.waitForFunction(()=>window.app?.initialized);
    const result=await page.evaluate(()=>{
      const ctx=document.createElement('canvas').getContext('2d');
      const words=['AnyConverter','ConversiónMultilingüe','Brugerindstillingsoversigt'];
      const samples=words.map(word=>{
        const node={...StudioKineticType.cue(undefined,'title',225,310),content:word+' Studio',
          size:92,minSize:44,maxLines:4,preserveWords:true,family:'editorial'};
        const layout=StudioTextLayout.layout(ctx,node,{x:0,y:0,width:660,height:270},1,'left');
        return {word,size:layout.size,lines:layout.rows.map(row=>row.text),truncated:layout.truncated};
      });
      const chains=['timeline','process'].map(type=>{
        const nodes=['Verify inventory received','Check product identifiers','Record processing result'].map((label,i)=>({id:'step-'+i,label}));
        const model={version:1,type,direction:'horizontal',nodes,edges:nodes.slice(1).map((row,i)=>({id:'link-'+i,from:nodes[i].id,to:row.id,route:'auto'}))};
        return {type,square:StudioDiagramLayout.layout(model,1),landscape:StudioDiagramLayout.layout(model,16/9)};
      });
      return {samples,chains};
    });
    console.log(JSON.stringify(result,null,2));
    assert.ok(result.samples.every(row=>row.size>=44 && !row.truncated && row.lines.some(line=>line.includes(row.word))));
    assert.ok(result.chains.every(row=>row.square.direction==='vertical'&&row.landscape.direction==='horizontal'&&
      row.square.nodes.every((node,i)=>node.w>row.landscape.nodes[i].w)));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
