/* Heat Atlas — data explorer heatmaps and CSV downloads */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const csv=rows=>rows.map(r=>r.map(v=>{const s=v==null?'':String(v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',')).join('\n');
const save=(name,rows)=>{const b=new Blob(['﻿'+csv(rows)],{type:'text/csv;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);};
const MF={tma:{label:'Temperature vs monthly normal',unit:'°C',fmt:v=>Math.abs(v)<0.05?'0.0':d3.format('+.1f')(v),scale:()=>d3.scaleDiverging(t=>d3.interpolateRdBu(1-t)).domain([-4,0,4]).clamp(true)},
 tm:{label:'Mean temperature',unit:'°C',fmt:d3.format('.1f'),scale:()=>d3.scaleSequential(d3.interpolateTurbo).domain([-20,36]).clamp(true)},
 pmp:{label:'Rainfall vs monthly normal',unit:'%',fmt:d3.format('.0f'),scale:()=>d3.scaleDiverging(d3.interpolateBrBG).domain([0,100,250]).clamp(true)},
 pm:{label:'Rainfall',unit:'mm',fmt:d3.format('.0f'),scale:()=>d3.scaleSequential(d3.interpolateBlues).domain([0,400]).clamp(true)}};

function ready(){
 const HA=window.HA,D=HA.D,Y=HA.Y,M=HA.M;
 const FAC=['t_anom','t_mean','t_max','t_min','hot_days','tropical_nights','precip_pct','precip_mm','humidity','solar','wind'];
 $('d-factor').replaceChildren(...FAC.map(k=>new Option(M[k].label,k)));
 const names=[...D.cities].sort((a,b)=>a.name.localeCompare(b.name));
 $('d-city').replaceChildren(...names.map(c=>new Option(c.name,c.name)));$('d-city').value=HA.S.city;
 const st={view:'years',factor:'t_anom',city:HA.S.city,mf:'tma',sort:'trend',cont:'',values:false};
 const on=(id,k,ev)=>$(id).addEventListener(ev||'change',e=>{st[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;sync();draw();});
 on('d-view','view');on('d-factor','factor');on('d-city','city');on('d-mfactor','mf');on('d-sort','sort');on('d-cont','cont');on('d-values','values');
 const sync=()=>{const yv=st.view==='years';$('d-factor-wrap').hidden=!yv;$('d-sort-wrap').hidden=!yv;$('d-cont-wrap').hidden=!yv;$('d-city-wrap').hidden=yv;$('d-mfactor-wrap').hidden=yv;};
 HA.on(w=>{if(w==='city'){st.city=HA.S.city;$('d-city').value=st.city;if(st.view==='months')draw();else draw();}});
 let current=[];
 const legend=(sc,dom,fmt,unit,label)=>{const L=$('d-legend');L.replaceChildren();const t=document.createElement('span');t.textContent=label;const a=document.createElement('span');a.textContent=fmt(dom[0])+' '+unit;const bar=document.createElement('span');bar.className='bar';bar.style.background='linear-gradient(90deg,'+d3.range(0,1.001,.1).map(x=>sc(dom[0]+(dom[dom.length-1]-dom[0])*x)).join(',')+')';const b=document.createElement('span');b.textContent=fmt(dom[dom.length-1])+' '+unit;L.append(t,a,bar,b);};
 const ink=c=>d3.hsl(c).l>.6?'#15171d':'#fff';
 function draw(){
  const el=$('d-heat');el.replaceChildren();
  if(st.view==='years'){
   const m=M[st.factor],sc=HA.scaleOf(st.factor);legend(sc,m.dom,m.fmt,m.unit,m.label);
   let rows=D.cities.filter(c=>!st.cont||c.continent===st.cont);
   const by={trend:c=>-c.trend.t_mean,last:c=>-c.s[st.factor][19],mean:c=>-d3.mean(c.s[st.factor]),name:c=>c.name,lon:c=>c.lon,lat:c=>-c.lat}[st.sort];
   rows=[...rows].sort((a,b)=>{const x=by(a),y=by(b);return typeof x==='string'?x.localeCompare(y):x-y;});
   current=[['city','country','continent'].concat(Y.map(String))].concat(rows.map(c=>[c.name,c.country,c.continent].concat(c.s[st.factor])));
   current.file='heatmap_'+st.factor+'_cities_x_years.csv';
   const W=Math.max(640,el.clientWidth),ml=150,mt=24,cw=(W-ml-56)/20,ch=st.values?20:17,H=mt+rows.length*ch;
   const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label',m.label+' for every city and year');
   svg.append('g').selectAll('text').data(Y).join('text').attr('x',(d,i)=>ml+i*cw+cw/2).attr('y',mt-8).attr('text-anchor','middle').style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','10px').text(d=>cw>=34||d%5===0||d==={{Y1}}?String(d):'');
   svg.append('text').attr('x',W-50).attr('y',mt-8).style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','10px').text('trend');
   const g=svg.append('g').selectAll('g').data(rows).join('g').attr('transform',(c,i)=>'translate(0,'+(mt+i*ch)+')');
   g.append('text').attr('x',ml-8).attr('y',ch/2).attr('dy','.35em').attr('text-anchor','end').style('fill',c=>c.name===HA.S.city?'#fff':'#b8bfcc').style('font-size','11px').style('font-weight',c=>c.name===HA.S.city?600:400).style('cursor','pointer').text(c=>(c.intervention?'◆ ':'')+c.name).on('click',(e,c)=>{HA.select(c.name);$('explore').scrollIntoView({behavior:HA.REDUCE?'auto':'smooth'});});
   g.each(function(c){const row=d3.select(this);row.selectAll('rect').data(c.s[st.factor]).join('rect').attr('x',(v,i)=>ml+i*cw+.5).attr('y',.5).attr('width',cw-1).attr('height',ch-1).attr('rx',2).style('fill',v=>sc(v))
     .on('mousemove',(e,v)=>{const i=[...e.currentTarget.parentNode.querySelectorAll('rect')].indexOf(e.currentTarget);HA.tip(e,c.name+' · '+Y[i],[m.short+': '+m.fmt(v)+' '+m.unit,'20-year average: '+m.fmt(d3.mean(c.s[st.factor]))+' '+m.unit,'warming trend: '+HA.fs2(c.trend.t_mean)+' °C/decade']);}).on('mouseleave',HA.untip);
    if(st.values&&cw>=30)row.selectAll('text.v').data(c.s[st.factor]).join('text').attr('class','v').attr('x',(v,i)=>ml+i*cw+cw/2).attr('y',ch/2).attr('dy','.35em').attr('text-anchor','middle').style('pointer-events','none').style('font-family','var(--mono)').style('font-size','9.5px').style('fill',v=>ink(sc(v))).text(v=>m.fmt(v));
    row.append('text').attr('x',W-50).attr('y',ch/2).attr('dy','.35em').style('fill',c.trend.t_mean>0?HA.HOT:HA.COLD).style('font-family','var(--mono)').style('font-size','10.5px').text(HA.fs2(c.trend.t_mean));});
  } else {
   const c=HA.byName.get(st.city),f=MF[st.mf],sc=f.scale(),vals=c[st.mf];legend(sc,sc.domain(),f.fmt,f.unit,f.label+' · '+c.name);
   current=[['year'].concat(MON)].concat(Y.map((y,yi)=>[y].concat(vals.slice(yi*12,yi*12+12))));current.file='heatmap_'+c.name.replace(/[^\w]+/g,'_')+'_'+st.mf+'_years_x_months.csv';
   const W=Math.max(480,el.clientWidth),ml=48,mt=24,cw=(W-ml)/12,ch=24,H=mt+20*ch;
   const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label',f.label+' in '+c.name+' by month');
   svg.append('g').selectAll('text').data(MON).join('text').attr('x',(d,i)=>ml+i*cw+cw/2).attr('y',mt-8).attr('text-anchor','middle').style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','11px').text(d=>d);
   svg.append('g').selectAll('text').data(Y).join('text').attr('x',ml-8).attr('y',(d,i)=>mt+i*ch+ch/2).attr('dy','.35em').attr('text-anchor','end').style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','11px').text(String);
   const cells=svg.append('g').selectAll('g').data(vals.map((v,i)=>({v,i}))).join('g').attr('transform',d=>'translate('+(ml+(d.i%12)*cw)+','+(mt+Math.floor(d.i/12)*ch)+')')
    .on('mousemove',(e,d)=>HA.tip(e,MON[d.i%12]+' '+({{Y0}}+Math.floor(d.i/12))+' · '+c.name,['temperature '+HA.f1(c.tm[d.i])+' °C (normal '+HA.f1(c.normal.t_month[d.i%12])+')','vs normal '+HA.fs(c.tma[d.i])+' °C','rainfall '+HA.f0(c.pm[d.i])+' mm ('+HA.f0(c.pmp[d.i])+'% of normal)'])).on('mouseleave',HA.untip);
   cells.append('rect').attr('x',.5).attr('y',.5).attr('width',cw-1).attr('height',ch-1).attr('rx',3).style('fill',d=>sc(d.v));
   if(st.values||cw>=44)cells.append('text').attr('x',cw/2).attr('y',ch/2).attr('dy','.35em').attr('text-anchor','middle').style('pointer-events','none').style('font-family','var(--mono)').style('font-size','10px').style('fill',d=>ink(sc(d.v))).text(d=>f.fmt(d.v));
  }
 }
 sync();draw();
 let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(draw,200);});
 // downloads
 $('dl-view').onclick=()=>save(current.file,current);
 $('dl-annual').onclick=()=>{const F=D.fields.concat(['t_anom','precip_pct']);save('heat_atlas_yearly_{{Y0}}_{{Y1}}.csv',[['city','country','continent','lat','lon','year'].concat(F)].concat(D.cities.flatMap(c=>Y.map((y,i)=>[c.name,c.country,c.continent,c.lat,c.lon,y].concat(F.map(f=>c.s[f][i]))))));};
 $('dl-monthly').onclick=()=>save('heat_atlas_monthly_{{Y0}}_{{Y1}}.csv',[['city','year','month','t_mean','t_normal','t_anom','precip_mm','precip_normal','precip_pct']].concat(D.cities.flatMap(c=>c.tm.map((v,i)=>[c.name,{{Y0}}+Math.floor(i/12),i%12+1,v,c.normal.t_month[i%12],c.tma[i],c.pm[i],+c.normal.p_month[i%12].toFixed(1),c.pmp[i]]))));
 $('dl-normals').onclick=()=>save('heat_atlas_normals_1991_2020.csv',[['city','t_mean','precip_mm','humidity','solar','wind'].concat(MON.map(m=>'t_'+m)).concat(MON.map(m=>'precip_'+m))].concat(D.cities.map(c=>{const n=c.normal;return [c.name,n.t_mean,n.precip_mm,n.humidity,n.solar,n.wind].concat(n.t_month).concat(n.p_month.map(v=>+v.toFixed(1)));})));
 $('dl-trends').onclick=()=>save('heat_atlas_cities_trends.csv',[['city','country','continent','lat','lon','intervention','trend_t_mean_per_decade','trend_t_max_per_decade','trend_t_min_per_decade','hot_days_{{Y0}}_{{Y0P9}}','hot_days_{{Y0P10}}_{{Y1}}','nights20_{{Y0}}_{{Y0P9}}','nights20_{{Y0P10}}_{{Y1}}','rain_mm_{{Y0}}_{{Y0P9}}','rain_mm_{{Y0P10}}_{{Y1}}']].concat(D.cities.map(c=>[c.name,c.country,c.continent,c.lat,c.lon,c.intervention?1:0,c.trend.t_mean,c.trend.t_max,c.trend.t_min].concat([c.dec.hot[0],c.dec.hot[1],c.dec.nights[0],c.dec.nights[1],c.dec.rain[0],c.dec.rain[1]].map(v=>+v.toFixed(2))))));
 $('dl-interv').onclick=()=>save('heat_atlas_interventions.csv',[['city','intervention','start_year','detail','source']].concat(D.cities.filter(c=>c.intervention).map(c=>[c.name,c.intervention.intervention,c.intervention.start_year,c.intervention.detail,c.intervention.source])));
}
if(window.HA&&window.HA.D&&window.HA.byName)ready();else window.addEventListener('ha-ready',ready);
})();
