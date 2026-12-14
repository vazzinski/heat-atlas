/* Heat Atlas — globe, city card and story charts */
(function(){
'use strict';
const f0=d3.format(',.0f'),f1=d3.format('.1f'),f2=d3.format('.2f'),fs=d3.format('+.1f'),fs2=d3.format('+.2f'),fT=d3.format('~g');
const HOT='#ff6b3d',COLD='#4cc9f0';
const REDUCE=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const rev=i=>t=>i(1-t);
const M={
 t_anom:{label:'Temperature vs 1991–2020 normal',short:'Temp. vs normal',unit:'°C',fmt:fs,dom:[-3,0,3],interp:rev(d3.interpolateRdBu)},
 trend:{label:'Warming trend {{Y0}}–{{Y1}}',short:'Trend',unit:'°C/decade',fmt:fs2,dom:[-1,0,1],interp:rev(d3.interpolateRdBu)},
 t_mean:{label:'Mean temperature',short:'Mean temp.',unit:'°C',fmt:f1,dom:[-5,32],interp:d3.interpolateTurbo},
 t_max:{label:'Average daily high',short:'Daily high',unit:'°C',fmt:f1,dom:[0,40],interp:d3.interpolateTurbo},
 t_min:{label:'Average daily low',short:'Daily low',unit:'°C',fmt:f1,dom:[-15,28],interp:d3.interpolateTurbo},
 hot_days:{label:'Days at or above 35 °C',short:'Days ≥ 35 °C',unit:'days',fmt:f0,dom:[0,200],interp:d3.interpolateInferno},
 tropical_nights:{label:'Nights at or above 20 °C',short:'Nights ≥ 20 °C',unit:'nights',fmt:f0,dom:[0,365],interp:d3.interpolateMagma},
 precip_pct:{label:'Rainfall vs 1991–2020 normal',short:'Rain vs normal',unit:'%',fmt:f0,dom:[40,100,160],interp:d3.interpolateBrBG},
 precip_mm:{label:'Total rainfall',short:'Rainfall',unit:'mm',fmt:f0,dom:[0,3000],interp:d3.interpolateBlues},
 humidity:{label:'Relative humidity',short:'Humidity',unit:'%',fmt:f0,dom:[20,90],interp:d3.interpolateGnBu},
 solar:{label:'Solar radiation at the surface',short:'Solar',unit:'kWh/m²/day',fmt:f2,dom:[2,7],interp:d3.interpolateYlOrBr},
 wind:{label:'Wind speed at 2 m',short:'Wind',unit:'m/s',fmt:f1,dom:[0,6],interp:d3.interpolatePuBu}
};
const scaleOf=k=>{const m=M[k];return (m.dom.length===3?d3.scaleDiverging(m.interp).domain(m.dom):d3.scaleSequential(m.interp).domain(m.dom)).clamp(true);};
const S={metric:'t_anom',yi:19,city:'Rome',onlyInt:false,cont:''};
const subs=[];const emit=what=>subs.forEach(f=>f(what));
const HA=window.HA={M,S,f0,f1,f2,fs,fs2,fT,HOT,COLD,REDUCE,scaleOf,on:f=>subs.push(f),emit};

// ---------- tooltip ----------
const tipEl=document.getElementById('tip');
HA.tip=(e,title,lines)=>{tipEl.replaceChildren();const b=document.createElement('b');b.textContent=title;tipEl.append(b);for(const l of lines){const d=document.createElement('div');d.className='m';d.textContent=l;tipEl.append(d);}tipEl.hidden=false;const w=tipEl.offsetWidth,h=tipEl.offsetHeight;let x=e.clientX+16,y=e.clientY-h-12;if(x+w>innerWidth-8)x=e.clientX-w-16;if(y<8)y=e.clientY+18;tipEl.style.left=x+'px';tipEl.style.top=y+'px';};
HA.untip=()=>{tipEl.hidden=true;};

const slope=(xs,ys)=>{const mx=d3.mean(xs),my=d3.mean(ys);let a=0,b=0;xs.forEach((x,i)=>{a+=(x-mx)*(ys[i]-my);b+=(x-mx)**2;});return a/b;};

Promise.all([d3.json('data.json'),d3.json('world.json')]).then(([D,W])=>{
 const Y=D.years;HA.Y=Y;HA.D=D;HA.W=W;
 // derived series
 for(const c of D.cities){const n=c.normal;c.s.t_anom=c.s.t_mean.map(v=>+(v-n.t_mean).toFixed(2));c.s.precip_pct=c.s.precip_mm.map(v=>+(v/n.precip_mm*100).toFixed(1));
  c.tma=c.tm.map((v,i)=>+(v-n.t_month[i%12]).toFixed(2));c.pmp=c.pm.map((v,i)=>n.p_month[i%12]>0?+(v/n.p_month[i%12]*100).toFixed(0):100);
  const half=k=>[d3.mean(c.s[k].slice(0,10)),d3.mean(c.s[k].slice(10))];
  c.dec={hot:half('hot_days'),nights:half('tropical_nights'),rain:half('precip_mm')};}
 HA.byName=new Map(D.cities.map(c=>[c.name,c]));
 HA.val=(c,k,yi)=>k==='trend'?c.trend.t_mean:c.s[k][yi];
 // all-city aggregates
 const byYear=Y.map((y,i)=>{const a=D.cities.map(c=>c.s.t_anom[i]);return {year:y,i,anom:d3.mean(a),above:a.filter(v=>v>0).length,n:a.length,hot:d3.mean(D.cities,c=>c.s.hot_days[i]),nights:d3.mean(D.cities,c=>c.s.tropical_nights[i])};});
 HA.byYear=byYear;
 const warm=byYear.reduce((a,b)=>b.anom>a.anom?b:a);
 const trends=D.cities.map(c=>c.trend.t_mean),meanTrend=d3.mean(trends),nWarm=trends.filter(v=>v>0).length;
 const nb=d3.mean(D.cities,c=>c.dec.nights[0]),na=d3.mean(D.cities,c=>c.dec.nights[1]);
 document.getElementById('ch1-text').textContent='In {{Y0}} the cities were, on average, '+fs(byYear[0].anom)+' °C from their normal and '+byYear[0].above+' of '+byYear[0].n+' were above it. In {{Y1}} the average was '+fs(byYear[19].anom)+' °C with '+byYear[19].above+' cities above normal; the peak came in '+warm.year+' ('+fs(warm.anom)+' °C).';
 const sorted=[...D.cities].sort((a,b)=>b.trend.t_mean-a.trend.t_mean);
 document.getElementById('ch2-text').textContent='Twenty years are enough to measure a trend. The fastest-warming cities in this set are '+sorted.slice(0,3).map(c=>c.name+' ('+fs2(c.trend.t_mean)+')').join(', ')+' °C per decade. '+(D.cities.length-nWarm)+' cities show no warming over this window, among them '+sorted.slice(-2).map(c=>c.name).join(' and ')+': monsoon cloud, irrigation, air pollution and natural swings can hide the global signal locally for a while.';
 initGlobe();initCity();initCharts();
 window.dispatchEvent(new Event('ha-ready'));
}).catch(err=>{document.querySelector('.lead').textContent='The data could not be loaded ('+err.message+').';});

// ---------- controls ----------
const $=id=>document.getElementById(id);
$('metric').addEventListener('change',e=>{S.metric=e.target.value;emit('metric');});
$('year').addEventListener('input',e=>{stopYears();setYear(+e.target.value-{{Y0}});});
const setYear=i=>{S.yi=i;$('year').value=String({{Y0}}+i);$('year-lab').textContent=String({{Y0}}+i);emit('year');};
HA.setYear=setYear;
$('only-int').addEventListener('change',e=>{S.onlyInt=e.target.checked;emit('filter');});
$('cont').addEventListener('change',e=>{S.cont=e.target.value;emit('filter');});
let yTimer=null;const stopYears=()=>{if(yTimer){clearInterval(yTimer);yTimer=null;}$('play-years').setAttribute('aria-pressed','false');$('play-years').textContent='▶ Play the years';};
$('play-years').addEventListener('click',()=>{if(yTimer){stopYears();return;}$('play-years').setAttribute('aria-pressed','true');$('play-years').textContent='❚❚ Pause';let i=0;setYear(0);yTimer=setInterval(()=>{i++;if(i>19){stopYears();return;}setYear(i);},800);});
HA.select=name=>{S.city=name;emit('city');};

// ---------- globe ----------
function initGlobe(){
 const el=$('globe'),D=HA.D;
 const svg=d3.select(el).append('svg').attr('role','img').attr('aria-label','Globe with 71 cities coloured by the selected factor');
 const defs=svg.append('defs');
 const halo=defs.append('radialGradient').attr('id','halo');halo.append('stop').attr('offset','78%').attr('stop-color','rgba(94,168,255,.0)');halo.append('stop').attr('offset','86%').attr('stop-color','rgba(94,168,255,.22)');halo.append('stop').attr('offset','100%').attr('stop-color','rgba(94,168,255,0)');
 const ocean=defs.append('radialGradient').attr('id','ocean').attr('cx','38%').attr('cy','32%');ocean.append('stop').attr('offset','0%').attr('stop-color','#16213a');ocean.append('stop').attr('offset','100%').attr('stop-color','#070b16');
 const glow=defs.append('filter').attr('id','glow').attr('x','-100%').attr('y','-100%').attr('width','300%').attr('height','300%');glow.append('feGaussianBlur').attr('stdDeviation','3').attr('result','b');const mg=glow.append('feMerge');mg.append('feMergeNode').attr('in','b');mg.append('feMergeNode').attr('in','SourceGraphic');
 const gHalo=svg.append('circle').style('fill','url(#halo)');
 const gSphere=svg.append('path').style('fill','url(#ocean)').style('stroke','rgba(255,255,255,.12)');
 const gGrat=svg.append('path').datum(d3.geoGraticule10()).style('fill','none').style('stroke','rgba(255,255,255,.06)').style('stroke-width',.6);
 const gLand=svg.append('g').style('fill','#26304a').style('stroke','#3a4766').style('stroke-width',.5);
 const gCity=svg.append('g'),gLab=svg.append('g').style('pointer-events','none');
 const proj=d3.geoOrthographic().clipAngle(90).precision(.5),path=d3.geoPath(proj);
 let rot=[-12,-38,0],k=1,spin=!REDUCE,hi=null;
 const c0=HA.byName.get(S.city);if(c0)rot=[-c0.lon+20,-c0.lat+8,0];
 const render=()=>{
  const W=Math.max(280,el.clientWidth),Sz=Math.min(W,Math.max(360,innerHeight-190),720);
  svg.attr('width',W).attr('height',Sz);proj.translate([W/2,Sz/2]).scale(Sz/2*.86*k).rotate(rot);
  gHalo.attr('cx',W/2).attr('cy',Sz/2).attr('r',Sz/2*.86*k*1.16);
  gSphere.datum({type:'Sphere'}).attr('d',path);gGrat.attr('d',path);
  gLand.selectAll('path').data(HA.W.features).join('path').attr('d',path);
  const ctr=[-rot[0],-rot[1]],sc=scaleOf(S.metric),r0=Math.max(4.5,Math.min(10,3.5+k*1.3));
  const vis=D.cities.filter(c=>d3.geoDistance([c.lon,c.lat],ctr)<Math.PI/2-.03&&(!S.onlyInt||c.intervention));
  gCity.selectAll('g').data(vis,c=>c.name).join(en=>{const g=en.append('g').style('cursor','pointer');g.append('circle').attr('class','ring');g.append('circle').attr('class','dot').attr('filter','url(#glow)');
    g.on('mousemove',(e,c)=>{const m=M[S.metric],v=HA.val(c,S.metric,S.yi);HA.tip(e,c.name+' · '+c.country,[m.short+(S.metric==='trend'?'':' '+({{Y0}}+S.yi))+': '+m.fmt(v)+' '+m.unit].concat(c.intervention?['◆ '+c.intervention.intervention]:[]).concat(['click for details']));}).on('mouseleave',HA.untip).on('click',(e,c)=>{HA.untip();HA.select(c.name);});return g;})
   .attr('transform',c=>'translate('+proj([c.lon,c.lat])+')')
   .each(function(c){const g=d3.select(this),sel=c.name===S.city||c.name===hi,v=HA.val(c,S.metric,S.yi),r=sel?r0+3:r0;
    g.select('.dot').attr('r',r).style('fill',sc(v)).style('stroke',sel?'#fff':'rgba(7,9,15,.8)').style('stroke-width',sel?2:1);
    g.select('.ring').attr('r',r+4).style('fill','none').style('stroke',c.intervention?'#ffb347':'none').style('stroke-dasharray','2.5 2.5').style('stroke-width',1.2);});
  const lab=vis.filter(c=>c.name===S.city||c.name===hi||k>=2.4||(k>=1.5&&c.intervention));
  gLab.selectAll('text').data(lab,c=>c.name).join('text').attr('x',c=>proj([c.lon,c.lat])[0]+r0+6).attr('y',c=>proj([c.lon,c.lat])[1]).attr('dy','.35em')
   .style('fill','#fff').style('font-size',c=>c.name===S.city?'14px':'11px').style('font-weight',c=>c.name===S.city?600:400).style('paint-order','stroke').style('stroke','rgba(7,9,15,.9)').style('stroke-width','3px').text(c=>c.name);
 };
 HA.globeHighlight=name=>{hi=name;render();};
 const centre=(c)=>{const to=[-c.lon,Math.max(-65,Math.min(65,-c.lat)),0];if(REDUCE){rot=to;render();return;}const it=d3.interpolate(rot.slice(),to);d3.select(el).transition('rot').duration(900).ease(d3.easeCubicInOut).tween('r',()=>t=>{rot=it(t);render();});};
 HA.centre=name=>{const c=HA.byName.get(name);if(c){spin=false;$('spin').setAttribute('aria-pressed','false');centre(c);}};
 svg.call(d3.drag().on('start',()=>{spin=false;$('spin').setAttribute('aria-pressed','false');d3.select(el).interrupt('rot');}).on('drag',e=>{const s=70/proj.scale();rot=[rot[0]+e.dx*s,Math.max(-85,Math.min(85,rot[1]-e.dy*s)),0];render();}));
 svg.on('wheel',e=>{e.preventDefault();k=Math.max(1,Math.min(8,k*Math.pow(1.0016,-e.deltaY)));render();},{passive:false});
 $('zin').onclick=()=>{k=Math.min(8,k*1.5);render();};$('zout').onclick=()=>{k=Math.max(1,k/1.5);render();};
 $('spin').setAttribute('aria-pressed',String(spin));$('spin').onclick=()=>{spin=!spin;$('spin').setAttribute('aria-pressed',String(spin));};
 d3.timer(()=>{if(spin&&!document.hidden){rot=[rot[0]+.12,rot[1],0];render();}});
 const legend=()=>{const m=M[S.metric],sc=scaleOf(S.metric),L=$('legend');L.replaceChildren();const t=document.createElement('div');t.textContent=m.label+(S.metric==='trend'?'':' · '+({{Y0}}+S.yi));const bar=document.createElement('div');bar.className='legend-bar';bar.style.background='linear-gradient(90deg,'+d3.range(0,1.001,.1).map(x=>sc(m.dom[0]+(m.dom[m.dom.length-1]-m.dom[0])*x)).join(',')+')';const e=document.createElement('div');e.className='legend-ends';const a=document.createElement('span'),b=document.createElement('span');a.textContent=m.fmt(m.dom[0])+' '+m.unit;b.textContent=m.fmt(m.dom[m.dom.length-1])+(m.dom.length===3?'':'+')+' '+m.unit;e.append(a,b);L.append(t,bar,e);};
 legend();render();
 HA.on(w=>{if(w==='city')HA.centre(S.city);if(w==='metric'||w==='year')legend();render();});
 window.addEventListener('resize',render);
}

// ---------- city card ----------
function initCity(){
 const D=HA.D,sel=$('city-select'),ssel=$('s-city');
 const opts=[...D.cities].sort((a,b)=>a.name.localeCompare(b.name));
 for(const s of [sel,ssel])s.replaceChildren(...opts.map(c=>new Option(c.name+(c.intervention?'  ◆':''),c.name)));
 sel.addEventListener('change',()=>HA.select(sel.value));
 const draw=()=>{const c=HA.byName.get(S.city),i=S.yi,y={{Y0}}+i;sel.value=S.city;
  $('cc-place').textContent=c.country+' · '+c.continent;$('cc-name').textContent=c.name;
  document.querySelectorAll('.city-ref').forEach(e=>e.textContent=c.name);
  const F=$('cc-facts');F.replaceChildren();
  const fact=(l,v,s,col)=>{const d=document.createElement('div');d.className='fact';const a=document.createElement('div');a.className='fact-l';a.textContent=l;const b=document.createElement('div');b.className='fact-v';b.textContent=v;if(col)b.style.color=col;d.append(a,b);if(s){const x=document.createElement('div');x.className='fact-s';x.textContent=s;d.append(x);}F.append(d);};
  const an=c.s.t_anom[i];
  fact('Mean temp. '+y,f1(c.s.t_mean[i])+' °C',fs(an)+' °C vs normal',an>0?HOT:COLD);
  fact('Daily high / low',f1(c.s.t_max[i])+' / '+f1(c.s.t_min[i])+' °C','hottest day '+f1(c.s.hottest_day[i])+' °C');
  fact('Days ≥ 35 °C',f0(c.s.hot_days[i]),'{{Y0}}–{{Y0P9S}} avg '+f0(c.dec.hot[0]));
  fact('Nights ≥ 20 °C',f0(c.s.tropical_nights[i]),'{{Y0}}–{{Y0P9S}} avg '+f0(c.dec.nights[0]));
  fact('Rainfall',f0(c.s.precip_mm[i])+' mm',f0(c.s.precip_pct[i])+'% of normal');
  fact('Humidity · wind',f0(c.s.humidity[i])+'% · '+f1(c.s.wind[i])+' m/s');
  fact('Solar radiation',f2(c.s.solar[i])+' kWh/m²/d');
  fact('Trend {{Y0}}–{{Y1}}',fs2(c.trend.t_mean)+' °C/dec','high '+fs2(c.trend.t_max)+' · low '+fs2(c.trend.t_min),c.trend.t_mean>0?HOT:COLD);
  const key=S.metric==='trend'?'t_anom':S.metric;$('cc-metric').textContent=M[key].label.toLowerCase();
  spark($('cc-spark'),c,key);
  const I=$('cc-interv');I.replaceChildren();if(c.intervention){const iv=c.intervention,box=document.createElement('div');box.className='interv';const b=document.createElement('div');b.className='interv-b';b.textContent='◆ Heat intervention'+(iv.start_year?' · since '+iv.start_year:'');const t=document.createElement('div');t.className='interv-t';t.textContent=iv.intervention;const p=document.createElement('p');p.textContent=iv.detail;box.append(b,t,p);if(/^https?:\/\//.test(iv.source)){const a=document.createElement('a');a.href=iv.source;a.target='_blank';a.rel='noopener';a.textContent='Source ↗';a.style.fontSize='13px';box.append(a);}I.append(box);}
 };
 $('cc-listen').addEventListener('click',()=>{ssel.value=S.city;ssel.dispatchEvent(new Event('change'));});
 draw();HA.on(w=>{if(w==='city'||w==='year'||w==='metric')draw();});
}
function spark(el,c,key){
 el.replaceChildren();const m=M[key],vals=c.s[key],Y=HA.Y;const norm={t_mean:c.normal.t_mean,precip_mm:c.normal.precip_mm,humidity:c.normal.humidity,solar:c.normal.solar,wind:c.normal.wind,t_anom:0,precip_pct:100}[key];
 const W=Math.max(240,el.clientWidth),H=140,mg={t:16,r:8,b:22,l:36};
 const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label',m.label+' in '+c.name);
 const ext=d3.extent(vals.concat(norm!=null?[norm]:[])),pad=(ext[1]-ext[0])*.15||1;
 const x=d3.scaleLinear().domain([{{Y0}},{{Y1}}]).range([mg.l,W-mg.r]),y=d3.scaleLinear().domain([ext[0]-pad,ext[1]+pad]).nice().range([H-mg.b,mg.t]);
 svg.append('g').attr('class','grid').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(4).tickSize(-(W-mg.l-mg.r)).tickFormat(''));
 svg.append('g').attr('class','axis').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(4).tickSize(0).tickPadding(6).tickFormat(fT)).select('.domain').remove();
 svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-mg.b)+')').call(d3.axisBottom(x).tickValues({{TICKS5}}).tickFormat(String).tickSize(0).tickPadding(6)).select('.domain').remove();
 if(norm!=null)svg.append('line').attr('x1',mg.l).attr('x2',W-mg.r).attr('y1',y(norm)).attr('y2',y(norm)).style('stroke','rgba(255,255,255,.35)').style('stroke-dasharray','4 4');
 const sc=scaleOf(key);
 const ar=d3.area().x((v,i)=>x(Y[i])).y0(y(norm!=null?norm:ext[0]-pad)).y1(v=>y(v)).curve(d3.curveMonotoneX);
 svg.append('path').datum(vals).attr('d',ar).style('fill','rgba(255,107,61,.10)');
 svg.append('path').datum(vals).attr('d',d3.line().x((v,i)=>x(Y[i])).y(v=>y(v))).style('fill','none').style('stroke','#fff').style('stroke-width',1.6);
 svg.append('g').selectAll('circle').data(vals).join('circle').attr('cx',(v,i)=>x(Y[i])).attr('cy',v=>y(v)).attr('r',(v,i)=>i===S.yi?5:2.6).style('fill',v=>sc(v)).style('stroke',(v,i)=>i===S.yi?'#fff':'none');
 const i=S.yi;svg.append('text').attr('x',Math.min(W-mg.r-10,Math.max(mg.l+10,x(Y[i])))).attr('y',y(vals[i])-10).attr('text-anchor','middle').style('fill','#fff').style('font-family','var(--mono)').style('font-size','12px').text(m.fmt(vals[i]));
 svg.append('rect').attr('x',mg.l).attr('y',0).attr('width',W-mg.l-mg.r).attr('height',H).style('fill','transparent').style('cursor','pointer')
  .on('mousemove',e=>{const yr=Math.round(x.invert(d3.pointer(e)[0])),j=yr-{{Y0}};if(j>=0&&j<20)HA.tip(e,c.name+' · '+yr,[m.short+': '+m.fmt(vals[j])+' '+m.unit].concat(norm!=null&&key!=='t_anom'&&key!=='precip_pct'?['normal: '+m.fmt(norm)]:[]).concat(['click to show this year']));})
  .on('mouseleave',HA.untip).on('click',e=>{const j=Math.round(x.invert(d3.pointer(e)[0]))-{{Y0}};if(j>=0&&j<20)HA.setYear(j);});
}
HA.spark=spark;

// ---------- story charts ----------
function axisL(svg,y,x0,w,fmt){svg.append('g').attr('class','grid').attr('transform','translate('+x0+',0)').call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(''));svg.append('g').attr('class','axis').attr('transform','translate('+x0+',0)').call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(6).tickFormat(fmt)).select('.domain').remove();}
function initCharts(){
 const D=HA.D,Y=HA.Y;
 const years=()=>{const el=$('ch-years');el.replaceChildren();const d=HA.byYear,W=Math.max(300,el.clientWidth),H=320,m={t:28,r:6,b:30,l:40};
  const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label','Average anomaly of all cities per year');
  const x=d3.scaleBand().domain(Y).range([m.l,W-m.r]).padding(.18),y=d3.scaleLinear().domain([Math.min(-.2,d3.min(d,r=>r.anom)),Math.max(.5,d3.max(d,r=>r.anom))]).nice().range([H-m.b,m.t]);
  axisL(svg,y,m.l,W-m.l-m.r,v=>(v>0?'+':'')+fT(v)+'°');
  svg.append('line').attr('x1',m.l).attr('x2',W-m.r).attr('y1',y(0)).attr('y2',y(0)).style('stroke','rgba(255,255,255,.4)');
  const sc=scaleOf('t_anom'),every=x.bandwidth()<24?5:1;
  svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-m.b)+')').call(d3.axisBottom(x).tickValues(Y.filter(v=>v%every===0||v==={{Y1}})).tickSize(0).tickPadding(8)).select('.domain').remove();
  const g=svg.append('g').selectAll('g').data(d).join('g').style('cursor','pointer').on('mousemove',(e,r)=>HA.tip(e,String(r.year),['average vs normal: '+fs(r.anom)+' °C','cities above normal: '+r.above+' of '+r.n,'days ≥ 35 °C per city: '+f1(r.hot),'nights ≥ 20 °C per city: '+f0(r.nights)])).on('mouseleave',HA.untip).on('click',(e,r)=>{HA.setYear(r.i);document.getElementById('explore').scrollIntoView({behavior:REDUCE?'auto':'smooth'});});
  g.append('rect').attr('x',r=>x(r.year)).attr('width',x.bandwidth()).attr('y',m.t).attr('height',H-m.t-m.b).style('fill','transparent');
  g.append('rect').attr('x',r=>x(r.year)).attr('width',x.bandwidth()).attr('y',r=>Math.min(y(0),y(r.anom))).attr('height',r=>Math.max(1,Math.abs(y(r.anom)-y(0)))).attr('rx',3).style('fill',r=>sc(r.anom*1.8)).style('stroke',r=>r.i===S.yi?'#fff':'none');
  if(x.bandwidth()>=28)g.append('text').attr('x',r=>x(r.year)+x.bandwidth()/2).attr('y',r=>r.anom>=0?y(r.anom)-7:y(r.anom)+14).attr('text-anchor','middle').style('fill','#dfe4ee').style('font-family','var(--mono)').style('font-size','11px').text(r=>fs(r.anom));
 };
 const rank=()=>{const el=$('ch-rank');el.replaceChildren();const rows=D.cities.filter(c=>(!S.cont||c.continent===S.cont)&&(!S.onlyInt||c.intervention)).sort((a,b)=>b.trend.t_mean-a.trend.t_mean);
  const W=Math.max(300,el.clientWidth),rh=19,m={t:4,r:50,b:24,l:Math.min(150,W*.38)},H=m.t+m.b+rows.length*rh;
  const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label','Cities ranked by warming trend');
  const x=d3.scaleLinear().domain([Math.min(-.4,d3.min(rows,c=>c.trend.t_mean)),Math.max(1,d3.max(rows,c=>c.trend.t_mean))]).nice().range([m.l+6,W-m.r]),y=d3.scaleBand().domain(rows.map(c=>c.name)).range([m.t,H-m.b]).padding(.22);
  svg.append('g').attr('class','grid').attr('transform','translate(0,'+(H-m.b)+')').call(d3.axisBottom(x).ticks(5).tickSize(-(H-m.t-m.b)).tickFormat(''));
  svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-m.b)+')').call(d3.axisBottom(x).ticks(5).tickSize(0).tickPadding(6).tickFormat(v=>(v>0?'+':'')+fT(v)+'°')).select('.domain').remove();
  svg.append('line').attr('x1',x(0)).attr('x2',x(0)).attr('y1',m.t).attr('y2',H-m.b).style('stroke','rgba(255,255,255,.4)');
  const sc=scaleOf('trend');
  const g=svg.append('g').selectAll('g').data(rows).join('g').style('cursor','pointer').on('click',(e,c)=>HA.select(c.name)).on('mousemove',(e,c)=>HA.tip(e,c.name+' · '+c.country,['trend: '+fs2(c.trend.t_mean)+' °C/decade','daily high '+fs2(c.trend.t_max)+' · low '+fs2(c.trend.t_min),'nights ≥ 20 °C: '+f0(c.dec.nights[0])+' → '+f0(c.dec.nights[1])+' a year'].concat(c.intervention?['◆ '+c.intervention.intervention]:[]))).on('mouseleave',HA.untip);
  g.append('rect').attr('x',0).attr('width',W).attr('y',c=>y(c.name)-2).attr('height',y.step()).style('fill',c=>c.name===S.city?'rgba(255,255,255,.06)':'transparent');
  g.append('rect').attr('x',c=>Math.min(x(0),x(c.trend.t_mean))).attr('width',c=>Math.abs(x(c.trend.t_mean)-x(0))).attr('y',c=>y(c.name)).attr('height',y.bandwidth()).attr('rx',2).style('fill',c=>sc(c.trend.t_mean));
  g.append('text').attr('x',m.l-6).attr('y',c=>y(c.name)+y.bandwidth()/2).attr('dy','.35em').attr('text-anchor','end').style('fill',c=>c.name===S.city?'#fff':'#c6ccd8').style('font-size','12px').style('font-weight',c=>c.name===S.city?600:400).text(c=>(c.intervention?'◆ ':'')+c.name);
  g.append('text').attr('x',c=>x(Math.max(0,c.trend.t_mean))+5).attr('y',c=>y(c.name)+y.bandwidth()/2).attr('dy','.35em').style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','11px').text(c=>fs2(c.trend.t_mean));
 };
 const factors=()=>{const el=$('ch-factors');el.replaceChildren();const c=HA.byName.get(S.city),n=c.normal;
  const specs=[
   {t:'Mean temperature',u:'°C',lines:[['t_mean','#fff']],norm:n.t_mean,sub:'trend '+fs2(c.trend.t_mean)+' °C/decade'},
   {t:'Daily high & low',u:'°C',lines:[['t_max',HOT],['t_min',COLD]],sub:'high '+fs2(c.trend.t_max)+' · low '+fs2(c.trend.t_min)+' °C/decade'},
   {t:'Days ≥ 35 °C',u:'days',bars:'hot_days',col:'#ff8a5b',sub:f1(c.dec.hot[0])+' → '+f1(c.dec.hot[1])+' a year ({{Y0}}–{{Y0P9S}} → {{Y0P10}}–{{Y1S}})'},
   {t:'Nights ≥ 20 °C',u:'nights',bars:'tropical_nights',col:'#a78bfa',sub:f0(c.dec.nights[0])+' → '+f0(c.dec.nights[1])+' a year ({{Y0}}–{{Y0P9S}} → {{Y0P10}}–{{Y1S}})'},
   {t:'Rainfall',u:'mm',bars:'precip_mm',col:'#5ea8ff',norm:n.precip_mm,sub:'{{Y0P10}}–{{Y1S}} vs {{Y0}}–{{Y0P9S}}: '+fs((c.dec.rain[1]-c.dec.rain[0])/c.dec.rain[0]*100)+'%'},
   {t:'Relative humidity',u:'%',lines:[['humidity','#7dd3c0']],norm:n.humidity,sub:'dashed: 1991–2020 normal'},
   {t:'Solar radiation',u:'kWh/m²/day',lines:[['solar','#ffd166']],norm:n.solar,sub:'dashed: 1991–2020 normal'},
   {t:'Wind at 2 m',u:'m/s',lines:[['wind','#9fb4ff']],norm:n.wind,sub:'dashed: 1991–2020 normal'}];
  const boxes=specs.map(s=>{const b=document.createElement('div');b.className='mini';const t=document.createElement('div');t.className='mini-t';t.textContent=s.t+' ('+s.u+')';const u=document.createElement('div');u.className='mini-s';u.textContent=s.sub;const ch=document.createElement('div');ch.className='chart';b.append(t,u,ch);el.append(b);return [s,ch];});
  for(const [s,ch] of boxes){const W=Math.max(200,ch.clientWidth),H=130,mg={t:10,r:4,b:20,l:34};const keys=s.bars?[s.bars]:s.lines.map(l=>l[0]);
   const vals=keys.flatMap(k=>c.s[k]).concat(s.norm!=null?[s.norm]:[]);let lo=s.bars?0:d3.min(vals),hi=d3.max(vals);const pad=(hi-lo)*.12||1;
   const svg=d3.select(ch).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label',s.t+' in '+c.name);
   const x=d3.scaleBand().domain(Y).range([mg.l,W-mg.r]).padding(.15),xc=yv=>x(yv)+x.bandwidth()/2,y=d3.scaleLinear().domain([s.bars?0:lo-pad,hi+pad]).nice().range([H-mg.b,mg.t]);
   svg.append('g').attr('class','grid').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(3).tickSize(-(W-mg.l-mg.r)).tickFormat(''));
   svg.append('g').attr('class','axis').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(3).tickSize(0).tickPadding(5).tickFormat(fT)).select('.domain').remove();
   svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-mg.b)+')').call(d3.axisBottom(x).tickValues({{TICKS3}}).tickSize(0).tickPadding(5)).select('.domain').remove();
   if(s.bars)svg.append('g').selectAll('rect').data(c.s[s.bars]).join('rect').attr('x',(v,i)=>x(Y[i])).attr('width',x.bandwidth()).attr('y',v=>y(v)).attr('height',v=>Math.max(0,y(0)-y(v))).attr('rx',1.5).style('fill',s.col).style('opacity',(v,i)=>i===S.yi?1:.75);
   else s.lines.forEach(([k,col])=>svg.append('path').datum(c.s[k]).attr('d',d3.line().x((v,i)=>xc(Y[i])).y(v=>y(v))).style("fill","none").style("stroke",col).style('stroke-width',1.8));
   if(s.norm!=null)svg.append('line').attr('x1',mg.l).attr('x2',W-mg.r).attr('y1',y(s.norm)).attr('y2',y(s.norm)).style('stroke','rgba(255,255,255,.4)').style('stroke-dasharray','4 4');
   svg.append('rect').attr('x',mg.l).attr('y',0).attr('width',W-mg.l-mg.r).attr('height',H).style('fill','transparent').on('mousemove',e=>{const j=Math.max(0,Math.min(19,Math.floor((d3.pointer(e)[0]-mg.l)/x.step())));HA.tip(e,c.name+' · '+Y[j],keys.map(k=>(M[k]?M[k].short:k)+': '+(M[k]?M[k].fmt(c.s[k][j]):f1(c.s[k][j]))+' '+s.u).concat(s.norm!=null?['normal: '+fT(+s.norm.toFixed(2))]:[]));}).on('mouseleave',HA.untip);}
 };
 const months=()=>{const el=$('ch-months');el.replaceChildren();const c=HA.byName.get(S.city),MON=['J','F','M','A','M','J','J','A','S','O','N','D'],MONL=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const W=Math.max(300,el.clientWidth),ml=44,mt=22,cw=(W-ml)/12,ch=Math.max(16,Math.min(26,cw*.55)),H=mt+20*ch;
  const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label','Monthly anomalies of '+c.name);
  const sc=d3.scaleDiverging(rev(d3.interpolateRdBu)).domain([-4,0,4]).clamp(true);
  svg.append('g').selectAll('text').data(MONL).join('text').attr('x',(d,i)=>ml+i*cw+cw/2).attr('y',mt-7).attr('text-anchor','middle').style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','11px').text((d,i)=>cw>34?d:MON[i]);
  svg.append('g').selectAll('text').data(Y).join('text').attr('x',ml-8).attr('y',(d,i)=>mt+i*ch+ch/2).attr('dy','.35em').attr('text-anchor','end').style('fill',(d,i)=>i===S.yi?'#fff':'#9aa3b5').style('font-family','var(--mono)').style('font-size','11px').text(String);
  svg.append('g').selectAll('rect').data(c.tma).join('rect').attr('x',(v,i)=>ml+(i%12)*cw+1).attr('y',(v,i)=>mt+Math.floor(i/12)*ch+1).attr('width',cw-2).attr('height',ch-2).attr('rx',3).style('fill',v=>sc(v))
   .on('mousemove',(e,v)=>{const idx=[...e.currentTarget.parentNode.children].indexOf(e.currentTarget);HA.tip(e,MONL[idx%12]+' '+({{Y0}}+Math.floor(idx/12))+' · '+c.name,['temperature '+f1(c.tm[idx])+' °C (normal '+f1(c.normal.t_month[idx%12])+')','difference '+fs(c.tma[idx])+' °C','rainfall '+f0(c.pm[idx])+' mm ('+f0(c.pmp[idx])+'% of normal)']);}).on('mouseleave',HA.untip);
  if(cw>=38)svg.append('g').style('pointer-events','none').selectAll('text').data(c.tma).join('text').attr('x',(v,i)=>ml+(i%12)*cw+cw/2).attr('y',(v,i)=>mt+Math.floor(i/12)*ch+ch/2).attr('dy','.35em').attr('text-anchor','middle').style('font-family','var(--mono)').style('font-size','10px').style('fill',v=>Math.abs(v)>2.3?'#fff':'#1a1d26').text(v=>fs(v));
 };
 const acting=()=>{const el=$('ch-acting');el.replaceChildren();
  const rows=D.cities.filter(c=>c.intervention).map(c=>{const peers=D.cities.filter(o=>o.continent===c.continent&&!o.intervention);const cm=d3.mean(peers,o=>o.trend.t_mean);return {c,t:c.trend.t_mean,cm,d:c.trend.t_mean-cm,n:peers.length};}).sort((a,b)=>a.d-b.d);
  const W=Math.max(300,el.clientWidth),rh=30,m={t:8,r:60,b:26,l:Math.min(130,W*.32)},H=m.t+m.b+rows.length*rh;
  const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label','Cities with heat interventions against their continent');
  const all=rows.flatMap(r=>[r.t,r.cm]),x=d3.scaleLinear().domain([Math.min(-.3,d3.min(all)),Math.max(.6,d3.max(all))]).nice().range([m.l+8,W-m.r]),y=d3.scaleBand().domain(rows.map(r=>r.c.name)).range([m.t,H-m.b]).padding(.3);
  svg.append('g').attr('class','grid').attr('transform','translate(0,'+(H-m.b)+')').call(d3.axisBottom(x).ticks(5).tickSize(-(H-m.t-m.b)).tickFormat(''));
  svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-m.b)+')').call(d3.axisBottom(x).ticks(5).tickSize(0).tickPadding(6).tickFormat(v=>(v>0?'+':'')+fT(v)+'°/dec')).select('.domain').remove();
  svg.append('line').attr('x1',x(0)).attr('x2',x(0)).attr('y1',m.t).attr('y2',H-m.b).style('stroke','rgba(255,255,255,.35)');
  const cy=r=>y(r.c.name)+y.bandwidth()/2;
  const g=svg.append('g').selectAll('g').data(rows).join('g').style('cursor','pointer').on('click',(e,r)=>HA.select(r.c.name)).on('mousemove',(e,r)=>HA.tip(e,r.c.name+' · '+r.c.intervention.intervention,['city trend '+fs2(r.t)+' °C/decade','other '+r.c.continent+' cities ('+r.n+') '+fs2(r.cm),'difference '+fs2(r.d)])).on('mouseleave',HA.untip);
  g.append('rect').attr('x',0).attr('width',W).attr('y',r=>y(r.c.name)-4).attr('height',y.step()).style('fill',r=>r.c.name===S.city?'rgba(255,255,255,.06)':'transparent');
  g.append('line').attr('x1',r=>x(r.cm)).attr('x2',r=>x(r.t)).attr('y1',cy).attr('y2',cy).style('stroke','rgba(255,255,255,.35)').style('stroke-width',2);
  g.append('circle').attr('cx',r=>x(r.cm)).attr('cy',cy).attr('r',5.5).style('fill','#07090f').style('stroke','#9aa3b5').style('stroke-width',1.6);
  g.append('circle').attr('cx',r=>x(r.t)).attr('cy',cy).attr('r',6.5).style('fill',r=>r.d<=0?COLD:HOT).attr('filter','url(#glow)');
  g.append('text').attr('x',m.l-8).attr('y',cy).attr('dy','.35em').attr('text-anchor','end').style('fill','#dfe4ee').style('font-size','13px').text(r=>'◆ '+r.c.name);
  g.append('text').attr('x',W-m.r+8).attr('y',cy).attr('dy','.35em').style('fill',r=>r.d<=0?COLD:HOT).style('font-family','var(--mono)').style('font-size','12px').text(r=>fs2(r.d));
 };
 const cards=()=>{const el=$('ch-cards');el.replaceChildren();for(const c of D.cities.filter(x=>x.intervention)){const iv=c.intervention,d=document.createElement('div');d.className='card'+(c.name===S.city?' sel':'');
  const h=document.createElement('h4');h.textContent=c.name;const t=document.createElement('div');t.className='interv-t';t.textContent=iv.intervention+(iv.start_year?' · since '+iv.start_year:'');const p=document.createElement('p');p.textContent=iv.detail;
  const f=document.createElement('div');f.className='card-f';const b=document.createElement('button');b.className='btn btn-small';b.textContent='Show on globe';b.onclick=()=>{HA.select(c.name);$('explore').scrollIntoView({behavior:REDUCE?'auto':'smooth'});};f.append(b);
  if(/^https?:\/\//.test(iv.source)){const a=document.createElement('a');a.href=iv.source;a.target='_blank';a.rel='noopener';a.textContent='Source ↗';f.append(a);}d.append(h,t,p,f);el.append(d);}};
 const heat=()=>{const el=$('ch-heat');el.replaceChildren();const rows=D.cities.filter(c=>(!S.cont||c.continent===S.cont)&&(!S.onlyInt||c.intervention)).sort((a,b)=>b.trend.t_mean-a.trend.t_mean);
  const W=Math.max(320,el.clientWidth),ml=Math.min(150,W*.3),mt=22,cw=(W-ml)/20,ch=17,H=mt+rows.length*ch;
  const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label','Anomaly of every city in every year');const sc=scaleOf('t_anom');
  svg.append('g').selectAll('text').data(Y).join('text').attr('x',(d,i)=>ml+i*cw+cw/2).attr('y',mt-7).attr('text-anchor','middle').style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','10px').text(d=>cw>=30||d%5===0||d==={{Y1}}?String(d):'');
  const g=svg.append('g').selectAll('g').data(rows).join('g').style('cursor','pointer').on('click',(e,c)=>HA.select(c.name));
  g.append('text').attr('x',ml-8).attr('y',(c,i)=>mt+i*ch+ch/2).attr('dy','.35em').attr('text-anchor','end').style('fill',c=>c.name===S.city?'#fff':'#b8bfcc').style('font-size','11px').style('font-weight',c=>c.name===S.city?600:400).text(c=>(c.intervention?'◆ ':'')+c.name);
  g.each(function(c,ri){d3.select(this).selectAll('rect').data(c.s.t_anom).join('rect').attr('x',(v,i)=>ml+i*cw+.5).attr('y',mt+ri*ch+.5).attr('width',cw-1).attr('height',ch-1).style('fill',v=>sc(v)).on('mousemove',(e,v)=>{const i=[...e.currentTarget.parentNode.querySelectorAll('rect')].indexOf(e.currentTarget);HA.tip(e,c.name+' · '+({{Y0}}+i),['mean '+f1(c.s.t_mean[i])+' °C · normal '+f1(c.normal.t_mean),'anomaly '+fs(v)+' °C']);}).on('mouseleave',HA.untip);});
 };
 const all=()=>{years();rank();factors();months();acting();cards();heat();};
 all();
 HA.on(w=>{if(w==='city'){rank();factors();months();acting();cards();heat();}if(w==='year'){years();factors();months();}if(w==='filter'){rank();heat();}});
 let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(all,200);});
}
})();
