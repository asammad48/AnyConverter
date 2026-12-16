(function(root){
  'use strict';
  const TYPES=Object.freeze(['bar','line','area']);
  const PATTERNS=Object.freeze(['solid','stripe','dot','horizontal','vertical','cross']);
  const CLASSIFICATIONS=Object.freeze(['documented','illustrative']);
  const LIMITS=Object.freeze({series:6,samples:60,label:80});
  const ID=/^[a-z][a-z0-9-]{0,35}$/;
  const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const only=(value,keys)=>object(value)&&Object.keys(value).every(key=>keys.includes(key));
  const label=(value,max=LIMITS.label)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
  const finite=value=>Number.isFinite(value);

  function validation(model){
    const errors=[];
    if(!only(model,['version','type','title','categories','axisType','series','units','range','source','style','reveal','accessibilityDescription'])) return ['chart.unsupportedFields'];
    if(model.version!==1) errors.push('chart.unsupportedVersion');
    if(!TYPES.includes(model.type)) errors.push('chart.unsupportedType');
    if(!label(model.title,120)||!label(model.units,32)) errors.push('chart.invalidLabels');
    const axis=model.axisType??'category';
    if (!['category','numeric'].includes(axis)) errors.push('chart.invalidCategories');
    if (!Array.isArray(model.categories)||model.categories.length<2||model.categories.length>LIMITS.samples||
      Array.from(model.categories).some((v,i)=>axis==='numeric'
        ? !finite(v)||(i>0&&v<=model.categories[i-1])
        : !(finite(v)||label(v,48)))) errors.push('chart.invalidCategories');
    if (axis==='numeric'&&Array.isArray(model.categories)&&finite(model.categories[0])&&finite(model.categories.at(-1))&&!finite(model.categories.at(-1)-model.categories[0])) errors.push('chart.invalidCategories');
    if(!Array.isArray(model.series)||!model.series.length||model.series.length>LIMITS.series) errors.push('chart.seriesLimit');
    if (errors.length) return [...new Set(errors)];
    const ids=new Set();
    for(const series of model.series){
      if (!object(series)) { errors.push('chart.invalidSeries'); continue; }
      if(!only(series,['id','label','values','pattern'])||(typeof series.id!=='string'||!ID.test(series.id))||ids.has(series.id)||!label(series.label)||
        !Array.isArray(series.values)||series.values.length!==model.categories?.length||Array.from(series.values).some(value=>value!==null&&!finite(value))||
        (series.pattern!==undefined&&!PATTERNS.includes(series.pattern))) errors.push(ids.has(series.id)?'chart.duplicateId':'chart.invalidSeries');
      ids.add(series.id);
    }
    if(!only(model.range,['min','max','justification'])||!finite(model.range?.min)||!finite(model.range?.max)||model.range.min>=model.range.max||!finite(model.range.max-model.range.min)) errors.push('chart.invalidRange');
    const values=model.series.flatMap(series=>series?.values).filter(finite);
    if(values.some(value=>value<model.range?.min||value>model.range?.max)) errors.push('chart.valueOutsideRange');
    if(['bar','area'].includes(model.type)&&(model.range?.min>0||model.range?.max<0)&&!label(model.range.justification||'',160)) errors.push('chart.nonzeroBaselineUndisclosed');
    if(!only(model.source,['label','url','classification','retrievalDate','license'])||!label(model.source?.label,160)||
      !CLASSIFICATIONS.includes(model.source?.classification)||
      (model.source.url!==undefined&&(typeof model.source.url!=='string'||!/^https:\/\//.test(model.source.url)))||
      (model.source.retrievalDate!==undefined&&(typeof model.source.retrievalDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(model.source.retrievalDate)))||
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
    if (!finite(step)||step<=0) return [min,max];
    const first=Math.floor(min/step);
    if (!Number.isSafeInteger(first)||!Number.isSafeInteger(first+12)) return [min,max];
    const precision=Math.max(1,Math.min(17,Math.ceil(Math.log10(Math.max(Math.abs(min),Math.abs(max))))-Math.floor(Math.log10(step))+1));
    const result=[];
    for(let offset=0;offset<12;offset++) {
      const value=Number(((first+offset)*step).toPrecision(precision));
      if (value>max) break;
      if (value>=min&&value!==result.at(-1)) result.push(value===0?0:value);
    }
    if (result.length<2) return [min,max];
    return result;
  }
  function geometry(model,width=1,height=1){
    const errors=validation(model); if(errors.length) return {ok:false,errors};
    const plot={x:width*.15,y:height*.17,width:width*.79,height:height*.51};
    const scale=value=>plot.y+plot.height-(value-model.range.min)/(model.range.max-model.range.min)*plot.height;
    const zero=scale(Math.max(model.range.min,Math.min(model.range.max,0)));
    const count=model.categories.length,seriesCount=model.series.length;
    const numeric=model.axisType==='numeric';
    const bar=model.type==='bar';
    const first=model.categories[0],last=model.categories.at(-1);
    const domain=model.categories.map((value,index)=>numeric?(value-first)/(last-first):(index+.5)/count);
    const gap=numeric?Math.min(...domain.slice(1).map((value,index)=>value-domain[index])):1/count;
    const inset=numeric&&bar?gap*.45:0;
    const categoryX=domain.map(fraction=>plot.x+plot.width*(inset+(1-2*inset)*fraction));
    const cell=plot.width*gap*(1-2*inset);
    const usedPatterns=new Set();
    const series=model.series.map((item,si)=>{
      const points=item.values.map((value,index)=>{
        const x=categoryX[index];
        const width=cell*.74/seriesCount;
        const barX=x-cell*.37+width*(si+.5);
        if(value===null) return {x:bar?barX:x,y:null,value:null,missing:true,index};
        return bar?{x:barX,y:scale(value),baseY:zero,width,value,index}:{x,y:scale(value),value,index};
      });
      const segments=[];
      let segment;
      for (const point of points) {
        if (point.missing) { segment=undefined; continue; }
        if (!segment) { segment=[]; segments.push(segment); }
        segment.push(point);
      }
      const preferred=item.pattern??PATTERNS[si];
      const pattern=usedPatterns.has(preferred)?PATTERNS.find(value=>!usedPatterns.has(value)):preferred;
      usedPatterns.add(pattern);
      return {id:item.id,label:item.label,pattern,points,segments};
    });
    return {ok:true,plot,zero,scale,ticks:ticks(model.range.min,model.range.max),series,categories:model.categories,categoryX,
      accessibilityDescription:model.accessibilityDescription||`${model.title}. ${model.series.map(s=>s.label+': '+s.values.map((v,i)=>model.categories[i]+' '+(v===null?'missing':v)).join(', ')).join('. ')}. ${model.units}. ${model.source.label}.`};
  }

  function marker(ctx,x,y,size,shape){
    ctx.beginPath();
    if (shape===0) ctx.arc(x,y,size,0,Math.PI*2);
    else if (shape===1) ctx.rect(x-size,y-size,2*size,2*size);
    else if (shape===2) {
      ctx.moveTo(x,y-size);
      ctx.lineTo(x+size,y);
      ctx.lineTo(x,y+size);
      ctx.lineTo(x-size,y);
      ctx.closePath();
    }
    else {
      const vertices=shape===3?3:shape===4?5:6;
      for (let i=0;i<vertices;i++) {
        const angle=i*Math.PI*2/vertices-Math.PI/2;
        const point=[x+Math.cos(angle)*size*1.25,y+Math.sin(angle)*size*1.25];
        if (i) ctx.lineTo(...point);
        else ctx.moveTo(...point);
      }
      ctx.closePath();
    }
    ctx.fill();
  }

  function barPattern(ctx,x,y,w,h,pattern,ink){
    ctx.fillRect(x,y,w,h);
    if (pattern==='solid'||h<1) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x,y,w,h);
    ctx.clip();
    ctx.strokeStyle=ink;
    ctx.fillStyle=ink;
    ctx.globalAlpha*=.65;
    ctx.lineWidth=2;
    const step=Math.max(4,Math.min(12,w/3));
    ctx.beginPath();
    if (pattern==='stripe') {
      for (let start=x-h;start<x+w;start+=step) {
        ctx.moveTo(start,y+h);
        ctx.lineTo(start+h,y);
      }
      ctx.stroke();
    } else if (pattern==='dot') {
      for (let row=y+step/2;row<y+h;row+=step) for (let col=x+step/2;col<x+w;col+=step) {
        ctx.moveTo(col+1,row);
        ctx.arc(col,row,1,0,Math.PI*2);
      }
      ctx.fill();
    } else {
      if (pattern!=='vertical') for (let row=y+step/2;row<y+h;row+=step) {
        ctx.moveTo(x,row);
        ctx.lineTo(x+w,row);
      }
      if (pattern!=='horizontal') for (let col=x+step/2;col<x+w;col+=step) {
        ctx.moveTo(col,y);
        ctx.lineTo(col,y+h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function fitText(ctx,value,width) {
    const chars=Array.from(String(value));
    if (ctx.measureText(value).width<=width) return String(value);
    const ellipsis='…';
    if (ctx.measureText(ellipsis).width>width) return '';
    while (chars.length&&ctx.measureText(chars.join('')+ellipsis).width>width) chars.pop();
    return chars.join('').trimEnd()+ellipsis;
  }

  const annotations={
    en:['× Missing observation','Illustrative','Truncated baseline','Axis offset'],
    es:['× Observación ausente','Ilustrativo','Línea base truncada','Desfase del eje'],
    da:['× Manglende observation','Illustrativt','Afkortet grundlinje','Akseforskydning']
  };

  function paint(ctx,model,box,progress,palette,reduced=false,locale='en'){
    const result=geometry(model,box.width,box.height); if(!result.ok) return result;
    const {plot}=result;
    const [missingText,illustrativeText,truncatedText,offsetText]=annotations[locale]??annotations.en;
    const p=reduced?1:Math.max(0,Math.min(1,progress));
    const unit=Math.min(box.width,box.height);
    const font=Math.max(11,unit*.029);
    const colors=[palette.accent,'#77aaf2','#efc96c','#e47f70','#a9d49b','#c7a1ef'];
    const bar=model.type==='bar';
    const patternIndex=pattern=>PATTERNS.indexOf(pattern);
    const dashes=[[],[8,5],[2,5],[12,4,2,4],[4,4],[14,6]];
    const show=(index,si)=>{
      if (model.reveal==='category') return Math.max(0,Math.min(1,p*model.categories.length-index));
      if (model.reveal==='series') return Math.max(0,Math.min(1,p*result.series.length-si));
      return p;
    };
    ctx.save();
    ctx.translate(box.x,box.y);
    ctx.font=`600 ${font}px "DejaVu Sans",sans-serif`;
    ctx.textBaseline='middle';
    ctx.strokeStyle=palette.muted;
    ctx.fillStyle=palette.muted;
    ctx.textAlign='right';
    // Show a disclosed offset when the axis is narrow relative to its values.
    const rangeSpan=model.range.max-model.range.min;
    const axisOffset=Math.abs(model.range.min)/rangeSpan>=100?result.ticks[0]:0;
    const offsetDigits=axisOffset?Math.max(1,Math.floor(Math.log10(rangeSpan/Math.abs(axisOffset)))+17):0;
    const usedTickLabels=new Set();
    for (const tick of result.ticks) {
      const y=result.scale(tick);
      ctx.globalAlpha=tick===0?.78:.34;
      ctx.beginPath();
      ctx.moveTo(plot.x,y);
      ctx.lineTo(plot.x+plot.width,y);
      ctx.stroke();
      ctx.globalAlpha=1;
      const value=axisOffset?Number((tick-axisOffset).toPrecision(offsetDigits)):tick;
      const candidates=[String(value),value.toExponential(2),value.toExponential(1),value.toExponential(0)];
      const label=candidates.find(text=>ctx.measureText(text).width<=plot.x-8);
      if (label&&!usedTickLabels.has(label)) {
        ctx.fillText(label,plot.x-6,y);
        usedTickLabels.add(label);
      }
    }
    result.series.forEach((series,si)=>{
      const shape=patternIndex(series.pattern);
      ctx.strokeStyle=ctx.fillStyle=colors[si];
      ctx.lineWidth=Math.max(2,unit*.005);
      for (const point of series.points) {
        if (!point.missing||show(point.index,si)<=0) continue;
        ctx.save();
        ctx.globalAlpha=show(point.index,si);
        ctx.textAlign='center';
        ctx.fillStyle=palette.ink;
        const x=bar?point.x:point.x+(si-(result.series.length-1)/2)*font*1.2;
        ctx.fillText('×',x,result.zero-font*.75);
        ctx.restore();
      }
      if (bar) {
        series.points.forEach(point=>{
          const alpha=show(point.index,si);
          if (point.missing||alpha<=0) return;
          ctx.globalAlpha=alpha;
          if (point.y===point.baseY) {
            // A baseline observation is present even though its bar has zero area.
            marker(ctx,point.x,point.y,Math.min(point.width*.4,Math.max(2,unit*.005)),shape);
          } else {
            barPattern(ctx,point.x-point.width/2,Math.min(point.y,point.baseY),point.width,Math.abs(point.baseY-point.y),series.pattern,palette.background);
          }
        });
      } else {
        ctx.setLineDash(dashes[shape]);
        for (const segment of series.segments) {
          for (let index=1;index<segment.length;index++) {
            const a=segment[index-1],b=segment[index];
            const alpha=Math.min(show(a.index,si),show(b.index,si));
            if (alpha<=0) continue;
            if (model.type==='area') {
              ctx.beginPath();
              ctx.moveTo(a.x,result.zero);
              ctx.lineTo(a.x,a.y);
              ctx.lineTo(b.x,b.y);
              ctx.lineTo(b.x,result.zero);
              ctx.closePath();
              ctx.globalAlpha=.18*alpha;
              ctx.fill();
            }
            ctx.beginPath();
            ctx.moveTo(a.x,a.y);
            ctx.lineTo(b.x,b.y);
            ctx.globalAlpha=alpha;
            ctx.stroke();
          }
          for (const point of segment) {
            ctx.globalAlpha=show(point.index,si);
            marker(ctx,point.x,point.y,Math.max(3,unit*.009),shape);
          }
        }
        ctx.setLineDash([]);
      }
      ctx.globalAlpha=1;
    });
    ctx.fillStyle=palette.ink;
    ctx.textAlign='center';
    let right=0;
    result.categories.forEach((value,index)=>{
      const x=result.categoryX[index],raw=String(value);
      const available=2*Math.min(x-right-4,box.width-x-4);
      if (available<=0) return;
      const endpoint=index===0||index===result.categories.length-1;
      const shown=endpoint?fitText(ctx,raw,available):raw;
      const half=ctx.measureText(shown).width/2;
      if (!shown||2*half>available) return;
      ctx.fillText(shown,x,plot.y+plot.height+font*1.15);
      right=x+half;
    });
    if (reduced||p===1) {
      const onlySeries=result.series.length===1&&result.series[0];
      if (onlySeries&&onlySeries.points.length<=6) {
        for (const point of onlySeries.points) {
          if (point.missing) continue;
          const value=String(point.value);
          const gap=Math.min(result.categoryX[point.index+1]-point.x||Infinity,point.x-result.categoryX[point.index-1]||Infinity);
          if (ctx.measureText(value).width+8<gap) ctx.fillText(value,point.x,Math.max(plot.y+font*.45,point.y-font*.8));
        }
      }
    }
    ctx.textAlign='left';
    ctx.font=`700 ${font*1.38}px "DejaVu Sans",sans-serif`;
    ctx.fillText(fitText(ctx,model.title,plot.width),plot.x,box.height*.07);
    ctx.font=`500 ${font*.9}px "DejaVu Sans",sans-serif`;
    if (axisOffset) ctx.fillText(offsetText+' '+axisOffset,plot.x,box.height*.12,plot.width);
    const hasMissing=result.series.some(series=>series.points.some(point=>point.missing));
    if (hasMissing) ctx.fillText(fitText(ctx,missingText,plot.width),plot.x,box.height*.74);
    const source=model.source.classification==='illustrative'?`${illustrativeText} · ${model.source.label}`:model.source.label;
    ctx.fillText(fitText(ctx,`${model.units} · ${source}`,plot.width),plot.x,box.height*.79);
    const truncated=(bar||model.type==='area')&&(model.range.min>0||model.range.max<0);
    if (truncated) ctx.fillText(fitText(ctx,`${truncatedText} · ${model.range.justification}`,plot.width),plot.x,box.height*.84);
    if (result.series.length>1) {
      const columns=Math.min(3,result.series.length);
      result.series.forEach((series,si)=>{
        const width=plot.width/columns;
        const x=plot.x+(si%columns)*width;
        const y=box.height*(truncated?.89:.86)+Math.floor(si/columns)*font*1.2;
        const shape=patternIndex(series.pattern);
        ctx.strokeStyle=ctx.fillStyle=colors[si];
        if (bar) barPattern(ctx,x,y-font*.36,font*1.5,font*.72,series.pattern,palette.background);
        else {
          ctx.setLineDash(dashes[shape]);
          ctx.beginPath();
          ctx.moveTo(x,y);
          ctx.lineTo(x+font*1.5,y);
          ctx.stroke();
          ctx.setLineDash([]);
          marker(ctx,x+font*.75,y,3,shape);
        }
        ctx.fillStyle=palette.ink;
        ctx.fillText(fitText(ctx,series.label,Math.max(1,width-font*2.2)),x+font*1.9,y);
      });
    }
    ctx.restore();return result;
  }
  root.StudioChartComponents={TYPES,PATTERNS,CLASSIFICATIONS,LIMITS,validation,validate,ticks,geometry,fitText,paint};
  if(typeof module!=='undefined') module.exports=root.StudioChartComponents;
})(typeof window!=='undefined'?window:globalThis);
