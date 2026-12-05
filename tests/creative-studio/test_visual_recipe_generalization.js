'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
for (const name of ['shot-registry','diagram-layout','chart-components','transition-engine','shot-components/scene-actions']) {
  require('../../assets/js/creative-studio/visual/' + name);
}
const api = require('../../assets/js/creative-studio/visual/visual-recipe');
const fixtures = [
  ['Friction brake','Explain why the wheel slows','Cause: Pad contacts the rotor\nEffect: Friction slows rotation\nHeat moves into the rotor','auto','en','cause-and-effect'],
  ['Reading a map','Locate a meeting point','Find north\nMatch the legend\nTrace the footpath','education','en','selected-structure'],
  ['Training costs','Compare costs and reject launch hype','Classroom: 460\nRemote: 180\nSavings: 280','auto','en','numeric-observations'],
  ['Desk caddy','Introduce three product benefits','The tray holds keys\nThe divider separates tools\nThe feet protect the table','launch','en','selected-structure'],
  ['Return handling','Explain warehouse intake','Scan parcel\nCheck condition\nReturn usable stock','operations','en','selected-structure'],
  ['Workshop services','Explain dependencies','Scanner -> Queue\nQueue -> Printer\nA launch date appears on labels','auto','en','explicit-relationships'],
  ['Harbor milestones','Show repairs in order','1978: Pier opens\n1992: New ramp installed\n2015: Lighting replaced','auto','en','dated-events'],
  ['Bygningens varmetab','Forklar hvorfor rummet køler','Årsag: Varm luft strømmer ud\nVirkning: Rummet køler\nLukning begrænser luftskiftet','auto','da','cause-and-effect'],
  ['Orden en la mesa','Comparar dos configuraciones','Antes: cables cruzan la mesa\nDespués: los cables van por un canal\nSe libera espacio para escribir','auto','es','before-and-after'],
  ['Taller','Mostrar el coste de dos opciones','Acceso libre: 0\nCon monitor: 35\nElige según tu experiencia','auto','es','numeric-observations'],
  ['Festival operations','Explain dates and costs','1980: First festival opens\n1995: Venue moves\nTickets: 10\nMeals: 12','auto','en','AMBIGUOUS_STRUCTURE'],
  ['Custom animation','Create a photorealistic talking tiger','Invent a 3D character\nGenerate a new voice\nMatch unsupplied reference footage','auto','en','UNRECOGNIZED_STRUCTURE']
];
const followups = [
  ['Compost milestones','Explain setup','2004: Bins added\n2007: Collection expands\nA new product launch is unrelated','auto','en','dated-events'],
  ['Other wording, same structure','What changed','Before: queue occupies the hallway\nAfter: queue uses the courtyard\nWaiting time is unchanged','auto','en','before-and-after'],
  ['Næsten samme pris','Sammenlign de to muligheder','Plan A: 15\nPlan B: -7\nBeløb er eksempler','auto','da','numeric-observations']
];
function evaluate([topic,purpose,facts,intent,locale,expected]) {
  const brief={topic,purpose,facts,intent,locale,aspect:'16:9',styleId:'product',audience:'Workshop participants'};
  let decision;
  try {
    decision=api.explain(brief);
  } catch (error) {
    assert.equal(error.code,expected);
    assert.throws(()=>api.generate(brief),{code:expected});
    return {brief,normalized:{...brief,facts:facts.split('\n')},decision:error.code,compiled:false,diagnostic:error.message};
  }
  assert.equal(decision.reason,expected);
  const recipe=api.generate(brief);
  assert.deepEqual(api.generate(brief),recipe);
  const {project,warnings}=api.compile(api.parse(JSON.stringify(recipe)));
  assert.equal(project.totalFrames,1350);
  assert.equal(project.shots.length,6);
  if (expected==='cause-and-effect') assert.equal(recipe.shots.find(shot=>shot.purpose==='mechanism').payload.diagram.nodes.length,2);
  if (expected==='before-and-after') assert.equal(recipe.shots.find(shot=>shot.purpose==='comparison').componentId,'comparison');
  return {brief,decision,recipe,warnings,compiled:true,timeline:project.shots.map(shot=>({
    id:shot.id,startFrame:shot.startFrame,durationFrames:shot.durationFrames,component:shot.customData.gallery.intent
  }))};
}
const result={initialBriefs:fixtures.map(evaluate),separateRegressionBriefs:followups.map(evaluate)};
if (process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');
console.log('12 audit briefs and 3 separate regression briefs matched their expected outcome.');
