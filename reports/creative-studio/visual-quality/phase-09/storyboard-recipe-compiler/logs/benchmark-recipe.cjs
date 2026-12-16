'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '../../../../../..');
for (const name of ['shot-registry','diagram-layout','chart-components','transition-engine','shot-components/scene-actions']) {
  require(path.join(root,'assets/js/creative-studio/visual',name));
}
const api = require(path.join(root,'assets/js/creative-studio/visual/visual-recipe'));
const input = JSON.parse(fs.readFileSync(path.join(__dirname,'../recipes/generated.visualrecipe.json'),'utf8'));
const brief = {...input, facts:'Describe the video you want to make\nReview the suggested shot sequence\nAdjust the visual treatment\nExport a playable film\nKeep the editable project for later'};
const encoded = JSON.stringify(input);
const timings = {};
const samples = 120;
function measure(name, action) {
  const durations = [];
  for (let i=0;i<samples;i++) {
    const start = performance.now();
    action();
    durations.push(performance.now()-start);
  }
  durations.sort((a,b)=>a-b);
  timings[name] = {medianMs:durations[59],p95Ms:durations[113],maxMs:durations.at(-1)};
}
measure('normalizeAndGenerate',()=>api.generate(brief));
measure('parseAndValidate',()=>api.parse(encoded));
measure('validateAndCompile',()=>api.compile(input));
measure('regenerate',()=>api.regenerate(input,input.shots[2].id));
console.log(JSON.stringify({samples,node:process.version,architecture:os.arch(),cpu:os.cpus()[0]?.model,timings},null,2));
