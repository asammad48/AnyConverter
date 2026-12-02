(function(root){
  'use strict';
  const TYPES=Object.freeze(['bar','line','area']);
  const CLASSIFICATIONS=Object.freeze(['documented','illustrative']);
  const LIMITS=Object.freeze({series:6,samples:60,label:80});
  const ID=/^[a-z][a-z0-9-]{0,35}$/;
  const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const only=(value,keys)=>object(value)&&Object.keys(value).every(key=>keys.includes(key));
  const label=(value,max=LIMITS.label)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
  const finite=value=>Number.isFinite(value);

  function validation(model){
    const errors=[];
    if(!only(model,['version','type','title','categories','series','units','range','source','style','reveal','accessibilityDescription'])) return ['chart.unsupportedFields'];
    if(model.version!==1) errors.push('chart.unsupportedVersion');
    if(!TYPES.includes(model.type)) errors.push('chart.unsupportedType');
    if(!label(model.title,120)||!label(model.units,32)) errors.push('chart.invalidLabels');
    if(!Array.isArray(model.categories)||model.categories.length<2||model.categories.length>LIMITS.samples||model.categories.some(v=>!label(String(v),48))) errors.push('chart.invalidCategories');
    if(!Array.isArray(model.series)||!model.series.length||model.series.length>LIMITS.series) errors.push('chart.seriesLimit');
    const ids=new Set();
    for(const series of model.series||[]){
      if(!only(series,['id','label','values','pattern'])||!ID.test(series.id||'')||ids.has(series.id)||!label(series.label)||
        !Array.isArray(series.values)||series.values.length!==model.categories?.length||series.values.some(value=>value!==null&&!finite(value))||
        (series.pattern!==undefined&&!['solid','stripe','dot'].includes(series.pattern))) errors.push(ids.has(series.id)?'chart.duplicateId':'chart.invalidSeries');
      ids.add(series.id);
    }
    if(!only(model.range,['min','max','justification'])||!finite(model.range?.min)||!finite(model.range?.max)||model.range.min>=model.range.max) errors.push('chart.invalidRange');
    const values=(model.series||[]).flatMap(series=>series.values).filter(finite);
    if(values.some(value=>value<model.range?.min||value>model.range?.max)) errors.push('chart.valueOutsideRange');
    if(model.type==='bar'&&model.range?.min>0&&!label(model.range.justification||'',160)) errors.push('chart.nonzeroBaselineUndisclosed');
    if(!only(model.source,['label','url','classification','retrievalDate','license'])||!label(model.source?.label,160)||
      !CLASSIFICATIONS.includes(model.source?.classification)||
      (model.source.url!==undefined&&!/^https:\/\//.test(model.source.url))||
      (model.source.retrievalDate!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(model.source.retrievalDate))||
      (model.source.classification==='documented'&&(!model.source.url||!model.source.retrievalDate||!label(model.source.license||'',100)))) errors.push('chart.invalidSource');
    if(model.style!==undefined&&!['columns','lines','soft-area'].includes(model.style)) errors.push('chart.invalidStyle');
    if(model.reveal!==undefined&&!['series','category','all'].includes(model.reveal)) errors.push('chart.invalidReveal');
    if(model.accessibilityDescription!==undefined&&!label(model.accessibilityDescription,400)) errors.push('chart.invalidDescription');
    return [...new Set(errors)];
  }
  const validate=model=>validation(model).length===0;
  function ticks(min,max,count=5){
    const span=max-min; if(!finite(span)||span<=0) return [];
    const rough=span/Math.max(2,count); const power=10**Math.floor(Math.log10(rough));
    const factor=[1,2,5,10].find(value=>value*power>=rough)||10; const step=factor*power;
    const start=Math.ceil(min/step)*step, result=[];
    for(let value=start;value<=max+step*1e-9&&result.length<12;value+=step) result.push(Number(value.toPrecision(12)));
    if(min===0&&!result.includes(0)) result.unshift(0);
    return result;
  }
  function geometry(model,width=1,height=1){
    const errors=validation(model); if(errors.length) return {ok:false,errors};
    const plot={x:width*.12,y:height*.12,width:width*.82,height:height*.68};
    const scale=value=>plot.y+plot.height-(value-model.range.min)/(model.range.max-model.range.min)*plot.height;
    const zero=scale(Math.max(model.range.min,Math.min(model.range.max,0)));
    const count=model.categories.length,seriesCount=model.series.length;
    const series=model.series.map((item,si)=>({id:item.id,label:item.label,pattern:item.pattern||['solid','stripe','dot'][si%3],points:item.values.map((value,index)=>{
      const x=plot.x+plot.width*(index+.5)/count;
      if(value===null) return {x,y:null,value:null,missing:true,index};
      if(model.type==='bar'){
        const cell=plot.width/count,barWidth=cell*.72/seriesCount;
        return {x:x-cell*.36+barWidth*(si+.5),y:scale(value),baseY:zero,width:barWidth,value,index};
      }
      return {x,y:scale(value),value,index};
    })}));
    return {ok:true,plot,zero,ticks:ticks(model.range.min,model.range.max),series,categories:model.categories,
      accessibilityDescription:model.accessibilityDescription||`${model.title}. ${model.series.map(s=>s.label+': '+s.values.map(v=>v===null?'missing':v).join(', ')).join('. ')}. ${model.units}.`};
  }
  function paint(ctx,model,box,progress,palette,reduced=false){
    const result=geometry(model,box.width,box.height); if(!result.ok) return result;
    const p=reduced?1:Math.max(0,Math.min(1,progress));
    ctx.save();ctx.translate(box.x,box.y);ctx.font=`600 ${Math.max(11,Math.min(box.width,box.height)*.028)}px "DejaVu Sans",sans-serif`;ctx.textBaseline='middle';
    ctx.strokeStyle=palette.muted;ctx.fillStyle=palette.muted;ctx.lineWidth=1.5;
    for(const tick of result.ticks){const y=result.plot.y+result.plot.height-(tick-model.range.min)/(model.range.max-model.range.min)*result.plot.height;
      ctx.globalAlpha=.38;ctx.beginPath();ctx.moveTo(result.plot.x,y);ctx.lineTo(result.plot.x+result.plot.width,y);ctx.stroke();ctx.globalAlpha=1;ctx.textAlign='right';ctx.fillText(String(tick),result.plot.x-8,y);}
    const colors=[palette.accent,'#77aaf2','#efc96c','#e47f70','#a9d49b','#c7a1ef'];
    result.series.forEach((series,si)=>{const color=colors[si%colors.length];ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=Math.max(2,Math.min(box.width,box.height)*.006);
      if(model.type==='bar') series.points.forEach((point,index)=>{if(point.missing)return;const reveal=model.reveal==='category'?Math.max(0,Math.min(1,p*model.categories.length-index)):p;
        const y=point.baseY+(point.y-point.baseY)*reveal;const h=Math.abs(point.baseY-y);ctx.globalAlpha=.92;ctx.fillRect(point.x-point.width/2,Math.min(y,point.baseY),point.width,h);});
      else {ctx.beginPath();let active=false;series.points.forEach((point,index)=>{if(point.missing||index/Math.max(1,series.points.length-1)>p){active=false;return;}if(!active){ctx.moveTo(point.x,point.y);active=true;}else ctx.lineTo(point.x,point.y);});
        if(model.type==='area'){ctx.globalAlpha=.2;ctx.lineTo(result.plot.x+result.plot.width,result.zero);ctx.lineTo(result.plot.x,result.zero);ctx.closePath();ctx.fill();ctx.globalAlpha=1;}ctx.stroke();
        series.points.forEach((point,index)=>{if(!point.missing&&index/Math.max(1,series.points.length-1)<=p){ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.fill();}});}
    });
    ctx.globalAlpha=1;ctx.fillStyle=palette.ink;ctx.textAlign='center';result.categories.forEach((value,index)=>ctx.fillText(String(value),result.plot.x+result.plot.width*(index+.5)/result.categories.length,result.plot.y+result.plot.height+18));
    ctx.textAlign='left';ctx.font=`700 ${Math.max(13,Math.min(box.width,box.height)*.036)}px "DejaVu Sans",sans-serif`;ctx.fillText(model.title,result.plot.x,result.plot.y-26);
    ctx.font=`500 ${Math.max(9,Math.min(box.width,box.height)*.021)}px "DejaVu Sans",sans-serif`;ctx.fillStyle=palette.muted;
    ctx.fillText(`${model.units} · ${model.source.classification==='illustrative'?'Illustrative data':model.source.label}`,result.plot.x,result.plot.y+result.plot.height+44);
    ctx.restore();return result;
  }
  root.StudioChartComponents={TYPES,CLASSIFICATIONS,LIMITS,validation,validate,ticks,geometry,paint};
  if(typeof module!=='undefined') module.exports=root.StudioChartComponents;
})(typeof window!=='undefined'?window:globalThis);
