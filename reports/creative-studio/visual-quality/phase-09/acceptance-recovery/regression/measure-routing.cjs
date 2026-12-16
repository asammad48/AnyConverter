const path=require('node:path');
const root=process.cwd();
const diagrams=require(path.join(root,'assets/js/creative-studio/visual/diagram-layout.js'));
const actions=require(path.join(root,'assets/js/creative-studio/visual/shot-components/scene-actions.js'));
const nodes=Array.from({length:32},(_,i)=>({id:'node-'+i,label:'Energiforsyningsnetværk '+i}));
const edges=[
  ...nodes.slice(1).map((node,i)=>({id:'chain-'+i,from:nodes[i].id,to:node.id,route:'auto'})),
  ...nodes.slice(0,17).map((node,i)=>({id:'branch-'+i,from:node.id,to:nodes[31-i].id,route:'auto'}))
];
const model={version:1,type:'flowchart',direction:'horizontal',nodes,edges};
const results=[];
for (const [width,height] of [[1920,1080],[1080,1920],[1080,1080]]) {
  const {scene}=diagrams.toScene(model,width/height,150);
  const box=actions.stageBox(width,height,scene);
  const start=performance.now();
  let worst=0,frames=0,findings=0,before=start;
  const unique=new Set();
  for (const {warnings} of actions.timelineDiagnostics(scene,box,150,height*.85)) {
    const after=performance.now();
    worst=Math.max(worst,after-before);
    frames++;
    findings+=warnings.length;
    for (const finding of warnings) unique.add(JSON.stringify(finding));
    before=performance.now();
  }
  results.push({width,height,frames,frameFindings:findings,uniqueFindings:unique.size,worstFrameMs:Math.round(worst),totalMs:Math.round(performance.now()-start)});
}
console.log(JSON.stringify({environment:'Cloud VM, Node '+process.version,nodes:nodes.length,edges:edges.length,results},null,2));
