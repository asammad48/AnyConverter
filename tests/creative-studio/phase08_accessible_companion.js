'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {AcStudioArchive}=require('../../assets/js/creative-studio/archive');

const root=path.resolve(process.argv[2]);
const archive=new AcStudioArchive();
const escape=value=>String(value??'').replace(/[&<>"']/g,character=>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const files=['production/solar-16x9', 'generalisation/circulation','generalisation/induction',
  'generalisation/assembly','generalisation/warehouse','generalisation/network','generalisation/financial','suspense/last-light'];

function chartTable(chart) {
  const source=chart.source;
  const metadata=[chart.units, source.label, source.classification,source.url,source.retrievalDate,source.license]
    .filter(Boolean).map(escape).join(' · ');
  const baseline=chart.range.justification?'<p>Baseline disclosure: '+escape(chart.range.justification)+'</p>':'';
  const body=chart.categories.map((value,index)=>'<tr><th scope="row">'+escape(value)+'</th>'+
    chart.series.map(series=>'<td>'+escape(series.values[index]??'Missing')+'</td>').join('')+'</tr>').join('');
  return '<p>'+metadata+'</p>'+baseline+'<table><caption>'+escape(chart.title)+'</caption>'+
    '<thead><tr><th scope="col">Observation</th>'+
    chart.series.map(series=>'<th scope="col">'+escape(series.label)+'</th>').join('')+
    '</tr></thead><tbody>'+body+'</tbody></table>';
}

const sections=files.map(file=>{
  const {project}=archive.unpackage(fs.readFileSync(path.join(root,file+'.acstudio')));
  const shots=project.shots.map(shot=>{
    const data=shot.customData.gallery;
    const caption=data.children.find(child=>child.id==='caption')?.value;
    const timing=Number.isFinite(shot.startFrame)?' · '+(shot.startFrame/(project.fps||30)).toFixed(2)+' s':'';
    const descriptions=(data.sceneActions?.objects||[]).filter(object=>object.label).map(object=>object.label);
    return '<section><h3>'+escape(shot.headline)+timing+'</h3>'+
      (caption?'<p>'+escape(caption)+'</p>':'')+
      (descriptions.length?'<p>Visible labels: '+descriptions.map(escape).join(' · ')+'</p>':'')+
      (data.chart?chartTable(data.chart):'')+'</section>';
  });
  return '<section><h2>'+escape(project.shots[0].headline)+'</h2><p><a href="'+escape(file+'.webm')+
    '">Play the film</a></p>'+shots.join('')+'</section>';
});

fs.writeFileSync(path.join(root,'ACCESSIBLE_COMPANION.html'),`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Phase 08 accessible production companion</title>
<style>
body{max-width:72ch;margin:2rem auto;padding:0 1rem;font:1.05rem/1.6 system-ui;color:#162321;background:#fff}
table{border-collapse:collapse;display:block;overflow:auto}td,th{padding:.4rem .65rem;border:1px solid #6e7c79;text-align:left}
a{color:#06476a}a:focus-visible{outline:3px solid #162321;outline-offset:4px}
</style>
<main><h1>Phase 08 accessible production companion</h1>
<p>Scene captions, selected visible labels, and exact chart observations extracted from the editable archives.
Units, source records, series names, and any applicable baseline disclosures are given in full.</p>
<p>The solar text applies to all three aspect ratios. The offline re-export changes the scene 3 load label.</p>
${sections.join('\n')}</main></html>\n`);
