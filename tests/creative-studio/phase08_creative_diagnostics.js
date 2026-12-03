'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {AcStudioArchive}=require('../../assets/js/creative-studio/archive');
const layout=require('../../assets/js/creative-studio/visual/diagram-layout');
const actions=require('../../assets/js/creative-studio/visual/shot-components/scene-actions');

const root=path.resolve(process.argv[2]);
const archive=new AcStudioArchive();
const results=[];
for (const folder of ['production','generalisation','suspense']) {
  const files=fs.readdirSync(path.join(root,folder)).filter(name=>name.endsWith('.acstudio'));
  for (const file of files) {
    const {project}=archive.unpackage(fs.readFileSync(path.join(root,folder,file)));
    const {width,height}=project.canvas;
    const aspect=width/height;
    const shots=[];
    for (const shot of project.shots) {
      const data=shot.customData.gallery;
      const scene=data.sceneActions??(data.diagram&&layout.toScene(data.diagram,aspect,shot.durationFrames).scene);
      if (!scene) continue;
      const stage=actions.stageBox(width,height,scene);
      const frames=[0,.25,.5,.75,1].map(fraction=>Math.floor(fraction*(shot.durationFrames-1)));
      shots.push({title:shot.headline,stage,samples:frames.map(frame=>({
        frame,warnings:actions.diagnostics(scene,stage,frame,height*.85)
      }))});
    }
    results.push({production:file,width,height,shots});
  }
}
fs.writeFileSync(path.join(root,'verification/scene-diagnostics.json'),JSON.stringify(results,null,2)+'\n');
const frames=results.flatMap(result=>result.shots.flatMap(shot=>shot.samples));
console.log(`${frames.length} archive-based diagnostic frames, ${frames.flatMap(frame=>frame.warnings).length} warnings.`);
