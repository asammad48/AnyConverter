const assert = require('node:assert/strict');
const {AcStudioArchive} = require('../../assets/js/creative-studio/archive');
const reader = new AcStudioArchive();
const fs = require('node:fs');
const path = require('node:path');
require('../../assets/js/creative-studio/visual/assets/procedural-catalog');
const diagrams = require('../../assets/js/creative-studio/visual/diagram-layout');
const charts = require('../../assets/js/creative-studio/visual/chart-components');
const renderer = require('../../assets/js/creative-studio/visual/shot-components/scene-actions');

const root = process.argv[2];
const projects = [
  ['production/solar-16x9', 1280, 720],
  ['production/solar-9x16', 720, 1280],
  ['production/solar-1x1', 960, 960],
  ['generalisation/supply-chain', 720, 1280],
  ['generalisation/milestones', 1280, 720],
  ['generalisation/water-cycle', 720, 1280],
  ['generalisation/urban-heat', 960, 960],
  ['generalisation/revenue-expenses', 960, 960],
];
const result = {};
let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
for (const [name, width, height] of projects) {
  const archive = path.join(root, name + '.acstudio');
  const project = reader.unpackage(fs.readFileSync(archive)).project;
  const start = performance.now();
  result[name] = project.shots.map(shot => {
    const {diagram, chart} = shot.customData.gallery;
    if (chart) {
      const geometry = charts.geometry(chart, width * .88, height * .60);
      check(geometry.ok, name);
      const series = geometry.series.map(item => ({
        label:item.label, pattern:item.pattern, points:item.points, segments:item.segments.map(segment=>segment.map(point=>point.index))
      }));
      series.forEach((item,index)=>check(item.points.every((point,i)=>point.value===chart.series[index].values[i]),name));
      return {title:shot.headline, plot:geometry.plot, ticks:geometry.ticks, zero:geometry.zero, x:geometry.categoryX,
        accessibilityDescription:geometry.accessibilityDescription, series};
    }
    const duration = shot.durationFrames;
    const generated = diagrams.toScene(diagram,width/height,duration);
    check(generated.ok,name);
    const scene = generated.scene;
    check(renderer.validate(scene,[],duration),name);
    check(scene.objects.every(item => item.x-item.w/2>=0 && item.x+item.w/2<=1 && item.y-item.h/2>=0 && item.y+item.h/2<=1),name);
    check(scene.links.every(link => link.end<duration),name);
    const box = renderer.stageBox(width,height,scene);
    const aspect = box.width/box.height;
    const frame = duration-1;
    const items = renderer.resolve(scene,frame,aspect);
    const routes = scene.links.map(link=>{
      const route = renderer.pathFor(link,items,box,frame);
      check(Boolean(route),name);
      const legs = route.segments.slice(0,-2);
      check(legs[0][0].every((v,i)=>v===renderer.anchor(items.get(link.from),link.fromAnchor,aspect)[i]),name);
      check(legs.at(-1)[1].every((v,i)=>Math.abs(v-renderer.anchor(items.get(link.to),link.toAnchor,aspect)[i])<1e-9),name);
      return {...link, legs, labelPoint:route.labelPoint};
    });
    const samples = [...new Set([0,Math.floor(duration*.5),Math.floor(duration*.74),Math.floor(duration*.85),frame])];
    const warnings = samples.map(sample=>({frame:sample,collisions:renderer.diagnostics(scene,box,sample,height*.86)}));
    const zoom = scene.focusSequence?.targets.map((target,i)=>{
      const {start,end,targets}=scene.focusSequence;
      const time=start+(i+.5)*(end-start)/targets.length;
      return {target,frame:time,zoom:renderer.projection(scene,box,items,time).zoom};
    });
    if (zoom) check(zoom.every(beat=>beat.zoom>1),name);
    return {title:shot.headline,stage:box,groups:scene.objects.filter(item=>item.kind==='group'),routes,warnings,zoom};
  });
  result[name + ':sampleMs'] = performance.now()-start;
}
fs.writeFileSync(path.join(root,'visual-diagnostics.json'), JSON.stringify({checks,result},null,2)+'\n');
console.log(`Phase 08 visual diagnostics: ${checks} checks passed; collision observations are recorded separately.`);
