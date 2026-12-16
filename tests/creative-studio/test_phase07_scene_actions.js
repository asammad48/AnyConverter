const assert = require('node:assert/strict');
const actions = require('../../assets/js/creative-studio/visual/shot-components/scene-actions');
const registry = require('../../assets/js/creative-studio/visual/shot-registry');

const group = {id:'pivot', kind:'group', x:.5, y:.45, w:0, h:0, keys:[{frame:10,angle:0},{frame:30,angle:90}]};
const lever = {id:'lever', kind:'card', parent:'pivot', x:.16, y:0, w:.32, h:.07};
const actor = {id:'actor',kind:'actor', x:.25,y:.6,w:.3,h:.4,contact:{target:'lever',anchor:'left',start:10,end:35},
  keys:[{frame:0,opacity:0},{frame:10,opacity:1},{frame:35,state:'hidden'}]};
const model = {version:1, objective:'Move an object from its pivot',intent:'Demonstrate a mechanism',
  objects:[group,lever,actor],links:[{from:'actor',to:'lever',start:10,end:25,toAnchor:'left'}],cues:[{frame:14,kind:'tap'}]};
assert(actions.validate(model,[],60));
assert(!actions.validate(model,[],14));
assert(!actions.validate({...model, objects:[actor,lever,group]}));
assert(!actions.validate({...model, objects:[group,lever,{...actor,contact:{...actor.contact,target:'missing'}}]}));
for (const aspect of [1.78,.56,1]) {
  for (let frame=0;frame<=60;frame++) {
    const list=actions.resolve(model,frame,aspect);
    const [x,y]=actions.anchor(list.get('lever'),'left',aspect);
    assert(Math.abs(x-group.x)<1e-9 && Math.abs(y-group.y)<1e-9);
    assert.equal(list.get('actor').opacity===0, frame===0||frame>=35);
  }
}
const qty = {id:'qty',kind:'quantity',x:.5,y:.5,w:.8,h:.2,value:4};
const budget = {version:1,objective:'Count a set',intent:'Validate a calculation',objects:[qty],links:[],
  budget:{total:12,rows:[{object:'qty',price:3}]}};
assert(actions.validate(budget));
assert(!actions.validate({...budget,objects:[{...qty,value:3}]}));
assert(!actions.validate({...model,objects:[{...group,kind:'media',slot:'unknown'},lever,actor]},['visual']));
const shot=registry.create({intent:'diagram',sceneActions:model,durationFrames:60});
assert.deepEqual(registry.read(JSON.parse(JSON.stringify(shot))),shot);
const old=registry.create({intent:'diagram'});
assert.deepEqual(registry.read(JSON.parse(JSON.stringify(old))),old);
console.log('Per-frame pivots, reach references, visibility, cue bounds, budget math and archive compatibility passed.');
