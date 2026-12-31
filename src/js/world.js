/* Heat Atlas — the whole planet: a colour-coded world map of yearly temperature anomalies and its sonification */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const REDUCE=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const fs=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1),fs2=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(2);
const dec=(b64,T)=>{const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new T(u.buffer);};
const VIEW={anom:{label:'Temperature vs 1991–2020 normal',dom:[-3,0,3],unit:'°C',fmt:fs},trend:{label:'Warming trend {{WY0}}–{{WY1}}',dom:[-1,0,1],unit:'°C per decade',fmt:fs2}};
let G=null,A=null,TR=null,NO=null,NL,NC,NY,cells,view='anom',pos=0,playT=null,W=0,H=0,ctx2=null,img=null,map=null,proj=null,sector=null;

fetch('world_grid.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}).then(g=>{
 G=g;NL=g.nlat;NC=g.nlon;NY=g.years.length;cells=NL*NC;
 A=dec(g.anom,Int8Array);TR=dec(g.trend,Int16Array);NO=dec(g.normal,Int16Array);
 pos=NY-1;
 // 24 longitude sectors (15° each), area-weighted over all latitudes, for the west-to-east arpeggio
 const w=d3.range(NL).map(i=>Math.cos((g.lat0-i*g.res)*Math.PI/180)),per=NC/24;
 sector=d3.range(NY).map(y=>d3.range(24).map(s=>{let a=0,ws=0;for(let i=0;i<NL;i++)for(let j=s*per;j<(s+1)*per;j++){a+=A[y*cells+i*NC+j]/10*w[i];ws+=w[i];}return a/ws;}));
 const gl=g.global,first=gl[0],last=gl[NY-1],peak=d3.maxIndex(gl);
 $('pl-lead').textContent='Every pixel is a 2.5° square of the Earth’s surface, land and ocean, coloured by how far its yearly mean temperature was from its own 1991–2020 normal. In '+g.years[0]+' the planet as a whole was '+fs2(first)+' °C from that normal; in '+g.years[NY-1]+' it was '+fs2(last)+' °C, and the warmest year was '+g.years[peak]+' ('+fs2(gl[peak])+' °C). Over these 30 years the surface warmed by '+fs2(g.global_trend)+' °C per decade, and '+Math.round(g.share_warming*100)+'% of it shows a warming trend.';
 $('pl-year').min=0;$('pl-year').max=NY-1;$('pl-year').value=NY-1;
 $('pl-year').addEventListener('input',e=>{stopPlay();setPos(+e.target.value);});
 $('pl-view').addEventListener('change',e=>{view=e.target.value;$('pl-year-wrap').style.opacity=view==='trend'?.4:1;draw();legend();});
 $('pl-play').addEventListener('click',()=>{if(playT){stopPlay();return;}sound.stop();animate(false);});
 $('pl-listen').addEventListener('click',()=>{if(sound.on){sound.stop();return;}stopPlay();sound.play();});
 $('pl-csv').addEventListener('click',()=>{const head=['year','global_anomaly_c'].concat(g.bands.map(b=>b.name));const rows=g.years.map((y,i)=>[y,gl[i]].concat(g.bands.map(b=>b.anom[i])));save('world_temperature_anomaly_'+g.years[0]+'_'+g.years[NY-1]+'.csv',[head].concat(rows).map(r=>r.join(',')).join('\n'));});
 $('pl-vol').addEventListener('input',e=>sound.vol(+e.target.value/100));
 build();legend();strip();
 let rt=null;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{build();strip();},150);});
}).catch(e=>{const el=$('pl-lead');if(el)el.textContent='The world map could not be loaded ('+e.message+').';});

const save=(name,text)=>{const b=new Blob([text],{type:'text/csv'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);};

// ---------- map ----------
function build(){
 const box=$('pl-map'),cw=box.clientWidth;if(!cw)return;
 W=Math.min(1100,Math.round(cw));H=Math.round(W*.49);
 const cv=$('pl-canvas'),sv=d3.select('#pl-svg');
 cv.width=W;cv.height=H;cv.style.width='100%';cv.style.height='auto';
 sv.attr('viewBox','0 0 '+W+' '+H).attr('width','100%').attr('height',null);
 proj=d3.geoEqualEarth().fitExtent([[4,4],[W-4,H-4]],{type:'Sphere'});
 // for each pixel: the cell to its north-west and the fractions toward the next cell (bilinear smoothing)
 map={i0:new Int32Array(W*H).fill(-1),fx:new Float32Array(W*H),fy:new Float32Array(W*H)};
 const res=G.res,lat0=G.lat0,lon0=G.lon0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const p=proj.invert([x+.5,y+.5]);if(!p||!isFinite(p[0])||Math.abs(p[1])>90||Math.abs(p[0])>180)continue;
  const q=proj(p);if(!q||Math.abs(q[0]-x-.5)>.6||Math.abs(q[1]-y-.5)>.6)continue;
  let fi=(lat0-p[1])/res,fj=(p[0]-lon0)/res;fi=Math.max(0,Math.min(NL-1.0001,fi));
  const i=Math.floor(fi),j=Math.floor(fj);
  map.i0[y*W+x]=i*NC+((j%NC)+NC)%NC;map.fy[y*W+x]=fi-i;map.fx[y*W+x]=fj-j;}
 ctx2=cv.getContext('2d');img=ctx2.createImageData(W,H);
 const path=d3.geoPath(proj);sv.selectAll('*').remove();
 sv.append('path').datum(d3.geoGraticule10()).attr('d',path).style('fill','none').style('stroke','rgba(255,255,255,.07)').style('stroke-width',.5);
 sv.append('g').selectAll('path').data(window.HA&&window.HA.W?window.HA.W.features:[]).join('path').attr('d',path).style('fill','none').style('stroke','rgba(7,9,15,.55)').style('stroke-width',.6);
 sv.append('path').datum({type:'Sphere'}).attr('d',path).style('fill','none').style('stroke','rgba(255,255,255,.22)');
 sv.append('line').attr('id','pl-scan').style('stroke','#fff').style('stroke-width',1.5).style('opacity',0);
 if(!window.HA||!window.HA.W)window.addEventListener('ha-ready',()=>build(),{once:true});
 const ov=$('pl-svg');ov.onmousemove=e=>hover(e);ov.onmouseleave=()=>window.HA&&HA.untip();
 draw();
}
let lut=null,lutView=null;
function colours(){if(lutView===view)return lut;const v=VIEW[view],sc=d3.scaleDiverging(t=>d3.interpolateRdBu(1-t)).domain(v.dom).clamp(true);lut=new Uint8Array(256*3);for(let k=0;k<256;k++){const c=d3.rgb(sc(v.dom[0]+(v.dom[2]-v.dom[0])*k/255));lut[k*3]=c.r;lut[k*3+1]=c.g;lut[k*3+2]=c.b;}lutView=view;return lut;}
function field(){ // values per cell for the current view and (fractional) year position
 const out=new Float32Array(cells);
 if(view==='trend'){for(let k=0;k<cells;k++)out[k]=TR[k]/100;return out;}
 const y0=Math.floor(pos),y1=Math.min(NY-1,y0+1),f=pos-y0;
 for(let k=0;k<cells;k++)out[k]=(A[y0*cells+k]*(1-f)+A[y1*cells+k]*f)/10;return out;}
function draw(){
 if(!img)return;const v=field(),L=colours(),d=VIEW[view].dom,lo=d[0],span=d[2]-d[0],px=img.data;
 for(let p=0;p<W*H;p++){const k=map.i0[p],o=p*4;if(k<0){px[o+3]=0;continue;}
  const i=Math.floor(k/NC),j=k-i*NC,i2=Math.min(NL-1,i+1),j2=(j+1)%NC,fx=map.fx[p],fy=map.fy[p];
  const val=(v[k]*(1-fx)+v[i*NC+j2]*fx)*(1-fy)+(v[i2*NC+j]*(1-fx)+v[i2*NC+j2]*fx)*fy;
  const c=Math.max(0,Math.min(255,Math.round((val-lo)/span*255)))*3;px[o]=L[c];px[o+1]=L[c+1];px[o+2]=L[c+2];px[o+3]=255;}
 ctx2.putImageData(img,0,0);
 const yi=Math.round(pos),now=$('pl-now');now.replaceChildren();
 const a=document.createElement('span');a.className='now-big';const b=document.createElement('span');b.className='now-small';
 if(view==='trend'){a.textContent='{{WY0}}–{{WY1}}';b.textContent='planet '+fs2(G.global_trend)+' °C per decade';}
 else{a.textContent=String(G.years[yi]);b.textContent='planet '+fs2(G.global[yi])+' °C vs 1991–2020';}
 now.append(a,b);
 $('pl-year-lab').textContent=String(G.years[yi]);
 markStrip(view==='trend'?-1:yi);
}
function setPos(p){pos=p;$('pl-year').value=String(Math.round(p));draw();}
function hover(e){
 if(!proj||!window.HA)return;const r=$('pl-svg').getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height,p=proj.invert([x,y]);
 if(!p||Math.abs(p[1])>90||!map||map.i0[Math.floor(y)*W+Math.floor(x)]<0){HA.untip();return;}
 const i=Math.max(0,Math.min(NL-1,Math.floor((G.lat0+G.res/2-p[1])/G.res))),j=((Math.floor((p[0]-G.lon0+G.res/2)/G.res))%NC+NC)%NC,k=i*NC+j,yi=Math.round(pos);
 const la=G.lat0-i*G.res,lo=G.lon0+j*G.res,ll=Math.abs(la).toFixed(1)+'°'+(la>=0?'N':'S')+' '+Math.abs(lo).toFixed(1)+'°'+(lo>=0?'E':'W');
 HA.tip(e,ll,[G.years[yi]+' vs normal: '+fs(A[yi*cells+k]/10)+' °C','normal 1991–2020: '+(NO[k]/10).toFixed(1)+' °C','trend {{WY0}}–{{WY1}}: '+fs2(TR[k]/100)+' °C/decade']);}
function legend(){const v=VIEW[view],sc=d3.scaleDiverging(t=>d3.interpolateRdBu(1-t)).domain(v.dom),L=$('pl-legend');L.replaceChildren();const t=document.createElement('div');t.textContent=v.label;const bar=document.createElement('div');bar.className='legend-bar';bar.style.background='linear-gradient(90deg,'+d3.range(0,1.001,.1).map(x=>sc(v.dom[0]+(v.dom[2]-v.dom[0])*x)).join(',')+')';const e=document.createElement('div');e.className='legend-ends';const a=document.createElement('span'),m=document.createElement('span'),b=document.createElement('span');a.textContent=v.fmt(v.dom[0])+' '+v.unit;m.textContent='0';b.textContent=v.fmt(v.dom[2])+'+';e.append(a,m,b);L.append(t,bar,e);}

// ---------- global mean strip ----------
let stripSel=null;
function strip(){
 const el=$('pl-strip');el.replaceChildren();const Wd=Math.max(280,el.clientWidth),Hd=150,mg={t:22,r:8,b:22,l:40};
 const svg=d3.select(el).append('svg').attr('width',Wd).attr('height',Hd).attr('role','img').attr('aria-label','Global mean temperature anomaly per year');
 svg.append('text').attr('x',mg.l).attr('y',12).style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','11px').text('Whole planet, yearly mean vs 1991–2020 (°C) · click a year');
 const x=d3.scaleBand().domain(d3.range(NY)).range([mg.l,Wd-mg.r]).padding(.15),ex=d3.extent(G.global),y=d3.scaleLinear().domain([Math.min(0,ex[0]),Math.max(0,ex[1])]).nice().range([Hd-mg.b,mg.t]);
 const sc=d3.scaleDiverging(t=>d3.interpolateRdBu(1-t)).domain([-1,0,1]).clamp(true);
 svg.append('g').attr('class','grid').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(4).tickSize(-(Wd-mg.l-mg.r)).tickFormat(''));
 svg.append('g').attr('class','axis').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(4).tickSize(0).tickPadding(6).tickFormat(v=>fs(v))).select('.domain').remove();
 stripSel=svg.append('g').selectAll('rect').data(G.global).join('rect').attr('x',(v,i)=>x(i)).attr('width',x.bandwidth()).attr('y',v=>Math.min(y(0),y(v))).attr('height',v=>Math.max(1,Math.abs(y(v)-y(0)))).style('fill',v=>sc(v)).style('cursor','pointer')
  .on('mousemove',(e,v)=>{const i=stripSel.nodes().indexOf(e.currentTarget);window.HA&&HA.tip(e,String(G.years[i]),['whole planet: '+fs2(v)+' °C vs 1991–2020']);}).on('mouseleave',()=>window.HA&&HA.untip())
  .on('click',e=>{const i=stripSel.nodes().indexOf(e.currentTarget);stopPlay();sound.stop();if(view==='trend'){view='anom';$('pl-view').value='anom';legend();}setPos(i);});
 const every=x.bandwidth()<22?5:1;
 svg.append('g').attr('class','axis').attr('transform','translate(0,'+(Hd-mg.b)+')').call(d3.axisBottom(x).tickValues(d3.range(NY).filter(i=>(G.years[i]%every)===0)).tickFormat(i=>String(G.years[i])).tickSize(0).tickPadding(6)).select('.domain').remove();
 markStrip(view==='trend'?-1:Math.round(pos));}
function markStrip(i){if(stripSel)stripSel.style('opacity',(v,k)=>i<0||k===i?1:k<i?.75:.35).style('stroke',(v,k)=>k===i?'#fff':'none').style('stroke-width',1.5);}

// ---------- play the years (silent) ----------
function animate(withSound,dur){
 if(view==='trend'){view='anom';$('pl-view').value='anom';legend();$('pl-year-wrap').style.opacity=1;}
 const per=dur||(REDUCE?900:650),t0=performance.now();$('pl-play').textContent='❚❚ Pause';$('pl-play').setAttribute('aria-pressed','true');
 setPos(0);
 const step=now=>{const p=Math.min(NY-1,(now-t0)/per);setPos(REDUCE?Math.floor(p):p);if(p<NY-1)playT=requestAnimationFrame(step);else stopPlay(true);};
 playT=requestAnimationFrame(step);}
function stopPlay(keep){if(playT)cancelAnimationFrame(playT);playT=null;$('pl-play').textContent='▶ Play the years';$('pl-play').setAttribute('aria-pressed','false');if(!keep&&G)setPos(Math.round(pos));}

// ---------- sonification ----------
const sound=(()=>{
 const PENT=[0,3,5,7,10],mtof=m=>440*Math.pow(2,(m-69)/12);
 let ac=null,bus=null,timers=[],raf=null;const S={on:false};
 const q=n=>{const deg=PENT.length*3,d=Math.max(0,Math.min(deg,Math.round(n*deg))),o=Math.floor(d/PENT.length);return 57+o*12+PENT[d%PENT.length];};
 function setup(){if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;comp.connect(ac.destination);
  const dl=ac.createDelay(1);dl.delayTime.value=.31;const fb=ac.createGain();fb.gain.value=.35;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2200;const wet=ac.createGain();wet.gain.value=.3;dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(wet);wet.connect(comp);
  bus=ac.createGain();bus.gain.value=(+$('pl-vol').value||70)/100*.8;bus.connect(comp);bus.connect(dl);}
 function note(t,m,dur,vel,pan){const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter(),p=ac.createStereoPanner?ac.createStereoPanner():null;o.type='triangle';o.frequency.value=mtof(m);f.type='lowpass';f.frequency.setValueAtTime(900+vel*3500,t);f.frequency.exponentialRampToValueAtTime(400,t+dur);const a=.11*vel;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(f);f.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(bus);}else g.connect(bus);o.start(t);o.stop(t+dur+.05);}
 function bell(t){[0,7,12].forEach((d,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=mtof(93+d);g.gain.setValueAtTime(0,t+i*.06);g.gain.linearRampToValueAtTime(.06,t+i*.06+.01);g.gain.exponentialRampToValueAtTime(.0001,t+i*.06+2.2);o.connect(g);g.connect(bus);o.start(t+i*.06);o.stop(t+i*.06+2.3);});}
 const at=(t,fn)=>timers.push(setTimeout(fn,Math.max(0,(t-ac.currentTime)*1000)));
 S.play=()=>{
  setup();S.on=true;$('pl-listen').textContent='■ Stop listening';
  if(view==='trend'){view='anom';$('pl-view').value='anom';legend();$('pl-year-wrap').style.opacity=1;}
  const yd=+$('pl-speed').value||2,t0=ac.currentTime+.2,per=24,sd=yd*.8/per,gl=G.global;
  // drone: pitch and brightness follow the planet's mean anomaly, gliding from year to year
  const o1=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();o1.type='sawtooth';o2.type='sawtooth';o2.detune.value=8;f.type='lowpass';f.Q.value=5;g.gain.value=0;o1.connect(f);o2.connect(f);f.connect(g);g.connect(bus);
  const dn=v=>Math.max(0,Math.min(1,(v+.6)/1.4));
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.06,t0+.6);
  const H0=G.history,recBefore=y=>Math.max(-Infinity,...H0.global.filter((v,i)=>H0.years[i]<y));
  G.years.forEach((yr,yi)=>{const tb=t0+yi*yd,n=dn(gl[yi]);
   [o1,o2].forEach(o=>o.frequency.setTargetAtTime(mtof(33+n*14),tb,yd*.25));f.frequency.setTargetAtTime(220+n*2600,tb,yd*.3);
   sector[yi].forEach((v,s)=>{const t=tb+s*sd,m=q(Math.max(0,Math.min(1,(v+2)/4))),vel=.25+Math.min(1,Math.abs(v)/1.5)*.7;note(t,m,sd*4,vel,-1+2*(s+.5)/per);});
   const isRec=gl[yi]>recBefore(yr);if(isRec)bell(tb+yd*.82);
   at(tb,()=>{setPos(yi);const n2=$('pl-now');const r=document.createElement('span');r.className='now-rec';r.textContent=isRec?'warmest year since '+H0.years[0]:'';n2.append(r);});
  });
  const te=t0+G.years.length*yd;g.gain.setValueAtTime(.06,te);g.gain.linearRampToValueAtTime(0,te+1.2);o1.start(t0);o2.start(t0);o1.stop(te+1.4);o2.stop(te+1.4);
  // scan line: moves west to east across the map in each year
  const scan=d3.select('#pl-scan');const loop=()=>{if(!S.on)return;const el=(ac.currentTime-t0)%yd/yd,yi=Math.floor((ac.currentTime-t0)/yd);if(ac.currentTime>=t0&&yi<G.years.length&&el<.8){const lon=-180+360*el/.8,a=proj([lon,85]),b=proj([lon,-85]);if(a&&b)scan.attr('x1',a[0]).attr('y1',a[1]).attr('x2',b[0]).attr('y2',b[1]).style('opacity',.8);}else scan.style('opacity',0);raf=requestAnimationFrame(loop);};raf=requestAnimationFrame(loop);
  at(te+1.3,()=>S.stop());
 };
 S.vol=v=>{if(bus&&ac)bus.gain.setTargetAtTime(v*.8,ac.currentTime,.05);};
 S.stop=()=>{timers.forEach(clearTimeout);timers=[];if(raf)cancelAnimationFrame(raf);raf=null;d3.select('#pl-scan').style('opacity',0);if(bus&&ac){const b=bus;b.gain.setTargetAtTime(0,ac.currentTime,.05);setTimeout(()=>b.disconnect(),400);bus=null;}S.on=false;const el=$('pl-listen');if(el)el.textContent='♪ Listen to the planet';};
 return S;})();
})();
