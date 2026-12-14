/* Heat Atlas — sonification lab (Web Audio + Web MIDI) */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const SCALES={minpent:[0,3,5,7,10],major:[0,2,4,5,7,9,11],dorian:[0,2,3,5,7,9,10],whole:[0,2,4,6,8,10],chrom:[0,1,2,3,4,5,6,7,8,9,10,11]};
const NOTE=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const noteName=m=>NOTE[m%12]+(Math.floor(m/12)-1);
const mtof=m=>440*Math.pow(2,(m-69)/12);
const P={mode:'city-years',city:'Rome',pitch:'t_anom',scale:'minpent',root:45,tempo:120,vol:.7,bass:true,noise:true,loop:false};
let ctx=null,bus=null,midiOut=null,timers=[],playing=false,ranges={};

function ready(){
 const HA=window.HA,D=HA.D;
 // global ranges for normalising each factor across all cities and years
 const all=k=>D.cities.flatMap(c=>c.s[k]);
 for(const k of ['t_max','tropical_nights','hot_days','humidity'])ranges[k]=d3.extent(all(k));
 ranges.t_anom=[-3,3];ranges.precip_pct=[30,200];ranges.tma=[-4.5,4.5];
 $('s-city').value=P.city;
 const bind=(id,key,conv)=>{const e=$(id);e.addEventListener(e.type==='checkbox'?'change':'input',()=>{P[key]=conv?conv(e):e.value;labels();preview();});e.addEventListener('change',()=>{P[key]=conv?conv(e):e.value;labels();preview();});};
 bind('s-mode','mode');bind('s-city','city');bind('s-pitch','pitch');bind('s-scale','scale');
 bind('s-root','root',e=>+e.value);bind('s-tempo','tempo',e=>+e.value);bind('s-vol','vol',e=>+e.value/100);
 bind('s-bass','bass',e=>e.checked);bind('s-noise','noise',e=>e.checked);bind('s-loop','loop',e=>e.checked);
 $('s-vol').addEventListener('input',()=>{if(bus)bus.gain.setTargetAtTime(P.vol*.8,ctx.currentTime,.05);});
 $('s-play').addEventListener('click',play);$('s-stop').addEventListener('click',stop);
 $('s-ch').replaceChildren(...Array.from({length:16},(_,i)=>new Option(String(i+1),String(i))));
 // MIDI: ask only when the person opens the menu
 let asked=false;
 const askMidi=()=>{if(asked)return;asked=true;if(!navigator.requestMIDIAccess){$('s-midi-note').textContent='This browser has no Web MIDI. Use Chrome or Edge to send MIDI.';return;}
  navigator.requestMIDIAccess().then(acc=>{const fill=()=>{const sel=$('s-midi'),cur=sel.value;sel.replaceChildren(new Option('Off',''),...[...acc.outputs.values()].map(o=>new Option(o.name,o.id)));sel.value=cur;if(acc.outputs.size===0)$('s-midi-note').textContent='No MIDI outputs found. Connect a device or create a virtual port (IAC Driver on macOS, loopMIDI on Windows), then reopen this menu.';else $('s-midi-note').textContent=acc.outputs.size+' MIDI output(s) found. Note = pitch, velocity = intensity, CC1 = pitch factor, CC74 = rainfall, CC71 = warm nights.';};
   fill();acc.onstatechange=fill;$('s-midi').onchange=()=>{midiOut=$('s-midi').value?acc.outputs.get($('s-midi').value):null;};}).catch(()=>{$('s-midi-note').textContent='MIDI access was not allowed by the browser.';});};
 $('s-midi').addEventListener('pointerdown',askMidi);$('s-midi').addEventListener('focus',askMidi);
 // downloads
 $('dl-city').addEventListener('click',()=>{const c=HA.byName.get(P.city);const head=['city','year'].concat(D.fields).concat(['t_anom','precip_pct']);const rows=D.years.map((y,i)=>[c.name,y].concat(D.fields.map(f=>c.s[f][i])).concat([c.s.t_anom[i],c.s.precip_pct[i]]));save(c.name.replace(/[^\w]+/g,'_')+'_{{Y0}}_{{Y1}}.csv',csv([head].concat(rows)));});
 $('dl-all').addEventListener('click',()=>{const head=['city','country','continent','lat','lon','year'].concat(D.fields).concat(['t_anom','precip_pct']);const rows=D.cities.flatMap(c=>D.years.map((y,i)=>[c.name,c.country,c.continent,c.lat,c.lon,y].concat(D.fields.map(f=>c.s[f][i])).concat([c.s.t_anom[i],c.s.precip_pct[i]])));save('heat_atlas_71_cities_{{Y0}}_{{Y1}}.csv',csv([head].concat(rows)));});
 $('dl-json').addEventListener('click',()=>{const a=document.createElement('a');a.href='data.json';a.download='heat_atlas_data.json';document.body.append(a);a.click();a.remove();});
 HA.on(w=>{if(w==='city'&&!playing){P.city=HA.S.city;$('s-city').value=P.city;preview();}});
 labels();preview();
}
const csv=rows=>rows.map(r=>r.map(v=>{const s=String(v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',')).join('\n');
const save=(name,text)=>{const b=new Blob([text],{type:'text/csv'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);};

function labels(){
 $('s-root-lab').textContent=noteName(P.root);$('s-tempo-lab').textContent=String(P.tempo);
 const HA=window.HA,m=HA.M[P.pitch],sc=P.scale==='chrom'?'chromatic':$('s-scale').selectedOptions[0].text.toLowerCase();
 const map=$('s-map');map.replaceChildren();
 const row=(k,v)=>{const d=document.createElement('div');const b=document.createElement('b');b.textContent=k+' ';d.append(b,document.createTextNode(v));map.append(d);};
 const r=P.mode==='city-months'?ranges.tma:ranges[P.pitch];
 row('Pitch →',(P.mode==='city-months'?'monthly temperature vs normal ('+HA.fs(r[0])+' to '+HA.fs(r[1])+' °C)':m.label+' ('+m.fmt(r[0])+' to '+m.fmt(r[1])+' '+m.unit+')')+', '+noteName(P.root)+' to '+noteName(P.root+36)+', '+sc);
 if(P.mode==='world')row('Order & stereo →','cities from west (left) to east (right); one bar per year');
 else row('Time →',P.mode==='city-years'?'one note per year, {{Y0}} → {{Y1}}':'one step per month, Jan {{Y0}} → Dec {{Y1}}');
 if(P.bass)row('Bass →','nights ≥ 20 °C (more warm nights, higher bass)');
 if(P.noise)row('Noise →','rainfall vs normal (wetter = louder, brighter hiss)');
 row('Loudness →','size of the departure from normal');
}

// value series for the current mode
function series(){
 const HA=window.HA,c=HA.byName.get(P.city);
 if(P.mode==='city-months')return c.tma.map((v,i)=>({label:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i%12]+' '+({{Y0}}+Math.floor(i/12)),v,norm:norm(v,ranges.tma),rain:c.pmp[i],nights:c.s.tropical_nights[Math.floor(i/12)],city:c.name,yi:Math.floor(i/12)}));
 return HA.Y.map((y,i)=>({label:String(y),v:c.s[P.pitch][i],norm:norm(c.s[P.pitch][i],ranges[P.pitch]),rain:c.s.precip_pct[i],nights:c.s.tropical_nights[i],anom:c.s.t_anom[i],city:c.name,yi:i}));
}
const norm=(v,r)=>Math.max(0,Math.min(1,(v-r[0])/(r[1]-r[0])));
const quant=n=>{const st=SCALES[P.scale],deg=st.length*3,d=Math.round(n*deg),oct=Math.floor(d/st.length);return P.root+oct*12+st[d%st.length];};

function preview(){drawChart(-1);}
function drawChart(pos){
 const HA=window.HA,el=$('s-chart');el.replaceChildren();
 let vals,labs,title;
 if(P.mode==='world'){const yi=pos>=0?Math.floor(pos/ worldCities().length):19;const cs=worldCities();vals=cs.map(c=>c.s[P.pitch][yi]);labs=cs.map(c=>c.name);title=HA.M[P.pitch].label+' · '+({{Y0}}+yi)+' · cities west → east';}
 else{const s=series();vals=s.map(o=>o.v);labs=s.map(o=>o.label);title=(P.mode==='city-months'?'Monthly temperature vs normal':HA.M[P.pitch].label)+' · '+P.city;}
 const W=Math.max(280,el.clientWidth),H=200,mg={t:24,r:10,b:22,l:40};
 const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label',title);
 svg.append('text').attr('x',mg.l).attr('y',12).style('fill','#9aa3b5').style('font-family','var(--mono)').style('font-size','11px').text(title);
 const x=d3.scaleBand().domain(d3.range(vals.length)).range([mg.l,W-mg.r]).padding(vals.length>60?0:.15);
 const ex=d3.extent(vals),y=d3.scaleLinear().domain([Math.min(0,ex[0]),Math.max(0,ex[1])]).nice().range([H-mg.b,mg.t]);
 svg.append('g').attr('class','grid').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(4).tickSize(-(W-mg.l-mg.r)).tickFormat(''));
 svg.append('g').attr('class','axis').attr('transform','translate('+mg.l+',0)').call(d3.axisLeft(y).ticks(4).tickSize(0).tickPadding(6).tickFormat(HA.fT)).select('.domain').remove();
 const key=P.mode==='city-months'?'t_anom':P.pitch,sc=HA.scaleOf(key);
 const cur=P.mode==='world'?(pos>=0?pos%worldCities().length:-1):pos;
 svg.append('g').selectAll('rect').data(vals).join('rect').attr('x',(v,i)=>x(i)).attr('width',Math.max(1,x.bandwidth())).attr('y',v=>Math.min(y(0),y(v))).attr('height',v=>Math.max(1,Math.abs(y(v)-y(0)))).style('fill',v=>sc(P.mode==='city-months'?v*.75:v)).style('opacity',(v,i)=>cur<0||i===cur?1:i<cur?.85:.35);
 if(cur>=0){svg.append('line').attr('x1',x(cur)+x.bandwidth()/2).attr('x2',x(cur)+x.bandwidth()/2).attr('y1',mg.t).attr('y2',H-mg.b).style('stroke','#fff').style('stroke-width',1.5);}
 const ticks=vals.length<=24?d3.range(vals.length).filter(i=>vals.length<=20||i%2===0):d3.range(0,vals.length,Math.ceil(vals.length/8));
 svg.append('g').attr('class','axis').attr('transform','translate(0,'+(H-mg.b)+')').call(d3.axisBottom(x).tickValues(ticks).tickFormat(i=>P.mode==='city-years'?labs[i].slice(2):P.mode==='city-months'?labs[i].slice(-4):'').tickSize(0).tickPadding(6)).select('.domain').remove();
}
const worldCities=()=>[...window.HA.D.cities].sort((a,b)=>a.lon-b.lon);

// ---------- audio ----------
function ensureAudio(){
 if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();}
 if(ctx.state==='suspended')ctx.resume();
 const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.connect(ctx.destination);
 const dry=ctx.createGain();dry.gain.value=1;dry.connect(comp);
 const dl=ctx.createDelay(1);dl.delayTime.value=.27;const fb=ctx.createGain();fb.gain.value=.32;const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;const wet=ctx.createGain();wet.gain.value=.28;
 dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(wet);wet.connect(comp);
 bus=ctx.createGain();bus.gain.value=P.vol*.8;bus.connect(dry);bus.connect(dl);
 if(!ensureAudio.noise){const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;ensureAudio.noise=b;}
}
function pluck(t,midi,dur,vel,pan,type){
 const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner?ctx.createStereoPanner():null,f=ctx.createBiquadFilter();
 o.type=type||'triangle';o2.type='sine';o.frequency.value=mtof(midi);o2.frequency.value=mtof(midi+12);
 f.type='lowpass';f.frequency.setValueAtTime(1200+vel*4000,t);f.frequency.exponentialRampToValueAtTime(500,t+dur);
 const a=.14*vel;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+.012);g.gain.exponentialRampToValueAtTime(a*.5,t+dur*.35);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 const g2=ctx.createGain();g2.gain.value=.25;o.connect(f);o2.connect(g2);g2.connect(f);f.connect(g);
 if(p){p.pan.value=pan||0;g.connect(p);p.connect(bus);}else g.connect(bus);
 o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05);
}
function bassNote(t,midi,dur){const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=mtof(midi);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.03);g.gain.setTargetAtTime(0,t+dur*.7,dur*.15);o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.2);}
function hiss(t,dur,amount){if(amount<=0)return;const s=ctx.createBufferSource();s.buffer=ensureAudio.noise;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=600+amount*3200;f.Q.value=.8;const g=ctx.createGain();const a=.09*amount;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+dur*.2);g.gain.linearRampToValueAtTime(0,t+dur);s.connect(f);f.connect(g);g.connect(bus);s.start(t,Math.random());s.stop(t+dur+.05);}
function midi(t,note,vel,dur,cc){if(!midiOut)return;const ch=+$('s-ch').value||0,ts=performance.now()+(t-ctx.currentTime)*1000;try{for(const [n,v] of cc)midiOut.send([0xB0|ch,n,Math.max(0,Math.min(127,Math.round(v)))],ts);midiOut.send([0x90|ch,note,Math.max(1,Math.min(127,Math.round(vel)))],ts);midiOut.send([0x80|ch,note,0],ts+dur*1000);}catch(e){}}

function at(t,fn){const ms=Math.max(0,(t-ctx.currentTime)*1000);timers.push(setTimeout(fn,ms));}
function setNow(big,small){const n=$('s-now');n.replaceChildren();const a=document.createElement('span');a.className='now-big';a.textContent=big;const b=document.createElement('span');b.className='now-small';b.textContent=small;n.append(a,b);}

function play(){
 stop(true);ensureAudio();playing=true;$('s-play').textContent='❚❚ Playing';
 const HA=window.HA,beat=60/P.tempo,t0=ctx.currentTime+.15;let end=t0;
 if(P.mode==='city-years'){
  const s=series(),step=beat;s.forEach((o,i)=>{const t=t0+i*step,n=quant(o.norm),vel=.35+Math.min(1,Math.abs(o.anom)/2.5)*.65;
   pluck(t,n,step*1.6,vel,0,'triangle');
   if(P.bass){const bn=P.root-12+SCALES[P.scale][Math.min(SCALES[P.scale].length-1,Math.floor(o.nights/366*SCALES[P.scale].length))];bassNote(t,bn,step*.95);}
   if(P.noise)hiss(t,step*.9,Math.max(0,Math.min(1.2,(o.rain-40)/140)));
   midi(t,n,vel*127,step*.9,[[1,o.norm*127],[74,Math.min(127,o.rain/200*127)],[71,o.nights/365*127]]);
   at(t,()=>{setNow(o.label,o.city+' · '+HA.M[P.pitch].short+' '+HA.M[P.pitch].fmt(o.v)+' '+HA.M[P.pitch].unit+' · '+noteName(n));drawChart(i);HA.setYear(o.yi);});});
  end=t0+s.length*step+1;
 } else if(P.mode==='city-months'){
  const s=series(),step=beat/4,o1=ctx.createOscillator(),o2=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain(),sub=ctx.createOscillator(),sg=ctx.createGain();
  o1.type='sawtooth';o2.type='sawtooth';o2.detune.value=9;f.type='lowpass';f.Q.value=6;g.gain.value=0;sub.type='sine';sg.gain.value=0;
  o1.connect(f);o2.connect(f);f.connect(g);g.connect(bus);sub.connect(sg);sg.connect(bus);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.07,t0+.3);sg.gain.setValueAtTime(0,t0);if(P.bass)sg.gain.linearRampToValueAtTime(.1,t0+.3);
  s.forEach((o,i)=>{const t=t0+i*step,n=quant(o.norm),fr=mtof(n);o1.frequency.setTargetAtTime(fr,t,step*.35);o2.frequency.setTargetAtTime(fr,t,step*.35);f.frequency.setTargetAtTime(350+o.norm*4200,t,step*.5);
   if(i%12===0)sub.frequency.setTargetAtTime(mtof(P.root-12+Math.round(o.nights/366*12)),t,step);
   if(P.noise&&o.rain>130)hiss(t,step*1.5,Math.min(1.2,(o.rain-100)/150));
   if(i%2===0)midi(t,n,60+o.norm*60,step*2,[[1,o.norm*127],[74,Math.min(127,o.rain/250*127)]]);
   at(t,()=>{setNow(o.label,o.city+' · '+HA.fs(o.v)+' °C vs normal · rain '+HA.f0(o.rain)+'% · '+noteName(n));drawChart(i);if(i%12===0)HA.setYear(o.yi);});});
  const te=t0+s.length*step;g.gain.setValueAtTime(.07,te);g.gain.linearRampToValueAtTime(0,te+.6);sg.gain.setValueAtTime(P.bass?.1:0,te);sg.gain.linearRampToValueAtTime(0,te+.6);
  [o1,o2,sub].forEach(o=>{o.start(t0);o.stop(te+.8);});end=te+1;
 } else {
  const cs=worldCities(),bar=beat*4,step=bar/cs.length;HA.Y.forEach((y,yi)=>{const tb=t0+yi*(bar+beat);
   if(P.bass){const avgN=d3.mean(cs,c=>c.s.tropical_nights[yi]);bassNote(tb,P.root-12+Math.round(avgN/366*7),bar);}
   cs.forEach((c,ci)=>{const t=tb+ci*step,v=c.s[P.pitch][yi],nn=norm(v,ranges[P.pitch]),n=quant(nn),vel=.25+Math.min(1,Math.abs(c.s.t_anom[yi])/2.5)*.6,pan=c.lon/180;
    pluck(t,n,step*5,vel,pan,'sine');if(P.noise&&c.s.precip_pct[yi]>140)hiss(t,step*3,.5);
    midi(t,n,vel*127,step*2,[[1,nn*127],[10,64+pan*63]]);
    at(t,()=>{if(ci%3===0||ci===cs.length-1){setNow(String(y),c.name+' · '+HA.M[P.pitch].short+' '+HA.M[P.pitch].fmt(v)+' · '+noteName(n));drawChart(yi*cs.length+ci);}HA.globeHighlight(c.name);if(ci===0)HA.setYear(yi);});});});
  end=t0+HA.Y.length*(bar+beat)+1;
 }
 at(end,()=>{if(P.loop&&playing)play();else stop();});
}
function stop(silent){
 timers.forEach(clearTimeout);timers=[];
 if(bus&&ctx){const b=bus;b.gain.setTargetAtTime(0,ctx.currentTime,.04);setTimeout(()=>b.disconnect(),300);bus=null;}
 if(midiOut){const ch=+$('s-ch').value||0;try{midiOut.send([0xB0|ch,123,0]);}catch(e){}}
 playing=false;$('s-play').textContent='▶ Play';if(window.HA&&window.HA.globeHighlight)window.HA.globeHighlight(null);
 if(silent!==true){drawChart(-1);}
}
if(window.HA&&window.HA.D)ready();else window.addEventListener('ha-ready',ready);
})();
