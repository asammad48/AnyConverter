const assert = require('node:assert/strict');
const puppet = require('../../assets/js/creative-studio/visual/puppet');
const actions = require('../../assets/js/creative-studio/visual/shot-components/scene-actions');

const actor = { id:'bird',kind:'actor',x:.38,y:.50,w:.49,h:.69,pose:'point',parent:'rig',
  keys:[{frame:0,angle:-4},{frame:70,angle:4}],
  contact:{target:'lever',anchor:'grip',start:12,end:63,required:true} };
const stage = {version:1,objective:'Verify animated reach',intent:'interaction',stageAspect:22/15,
  camera:{target:'lever',start:15,end:60,scale:1.05},links:[],objects:[
    {id:'rig',kind:'group',x:0,y:0,w:0,h:0,keys:[{frame:0,scale:.96},{frame:70,scale:1.02}]},
    actor,
    {id:'pivot',kind:'group',x:.53,y:.56,w:0,h:0,keys:[{frame:0,angle:0},{frame:63,angle:-29}]},
    {id:'lever',kind:'symbol',symbol:'lever',x:.08,y:0,w:.17,h:.08,parent:'pivot'}
  ]};

async function main(){
  assert(actions.validate(stage,[],80));
  assert(!actions.validate(stage,[],62));
  global.Image = class { naturalWidth=2048; async decode() {} };
  await puppet.prepare();
  const noop=()=>{};
  let drawn;
  const ctx={save:noop,restore:noop,translate:noop,scale:noop,rotate:noop,drawImage:noop,
    beginPath:noop,ellipse:noop,fill:noop,moveTo:noop,stroke:noop,
    quadraticCurveTo(_a,_b,x,y){drawn=[x,y];}};
  for(const [width,height] of [[1280,720],[720,1280],[960,960]]){
    const box=actions.stageBox(width,height,stage);
    assert.equal(actions.firstUnreachable(stage,box),null);
    for(let frame=0;frame<80;frame++){
      const poses=actions.resolve(stage,frame,box.width/box.height);
      const bird=poses.get('bird');
      const camera=actions.projection(stage,box,poses,frame);
      const contact=actions.contactAt(bird,poses,box,frame,camera);
      if(frame<12 || frame>63) {assert.equal(contact,null);continue;}
      assert(contact.reachable && contact.distance<1e-7,`${width}×${height} frame ${frame}`);
      const w=bird.w*box.width,h=bird.h*box.height, rig={x:-w/2,y:-h/2,width:w,height:h};
      const state={armPose:'point',reachPoint:contact.reachPoint};
      puppet.draw(ctx,rig,state,'point');
      const wing=puppet.wingGeometry(rig,state,'point');
      assert.deepEqual(drawn,wing.end);
      const [x,y]=wing.visible, t=bird.angle*Math.PI/180;
      const point=camera.point([bird.x+(x*Math.cos(t)-y*Math.sin(t))*bird.scale/box.width,
        bird.y+(x*Math.sin(t)+y*Math.cos(t))*bird.scale/box.height]);
      assert(Math.hypot(point[0]-contact.target[0],point[1]-contact.target[1])<1e-7);
    }
  }
  const far={...stage,objects:stage.objects.map(node=>node.id==='pivot'?{...node,x:.92}:node)};
  assert(actions.firstUnreachable(far,actions.stageBox(960,960,far)).distance>10);
  const diagram={version:1,objective:'Trace a delivery route',intent:'Process',objects:[
    {id:'source',kind:'dot',x:.10,y:.50,w:.08,h:.10},
    {id:'target',kind:'dot',x:.90,y:.50,w:.08,h:.10},
    {id:'label',kind:'text',x:.48,y:.50,w:.22,h:.10,label:'Courier'},
    {id:'overlay',kind:'media',slot:'image',x:.53,y:.48,w:.18,h:.09}
  ],links:[{from:'source',to:'target',start:0,end:20}]};
  const box=actions.stageBox(1280,720);
  assert(actions.diagnostics(diagram,box,20).some(w=>w.roles.includes('source → target')));
  assert(actions.diagnostics(diagram,box,20).some(w=>w.roles.join() === 'label,overlay'));
  assert(actions.diagnostics(diagram,box,20,720*.50).some(w=>w.roles.includes('caption')));
  const intentional={...diagram,links:diagram.links.map(link=>({...link,overlap:true})),
    objects:diagram.objects.map(item=>item.id==='overlay'?{...item,overlap:true}:item)};
  assert.deepEqual(actions.diagnostics(intentional,box,20),[]);
  console.log('Drawn wing endpoints match target contact on every authored frame in all three aspects. Unreachable and collision fixtures detected.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
