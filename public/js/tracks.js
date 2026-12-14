/* Heat Atlas — the Vert team's own sonifications (from sonifications/tracks.json) and local file preview */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const fmtT=s=>!isFinite(s)?'--:--':Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const safe=(u,base)=>{if(!u)return null;if(/^https:\/\//.test(u))return u;if(/^[\w.\- ]+$/.test(u))return base+encodeURIComponent(u);return null;};
let actx=null;const peaksCache=new Map();
async function peaks(src,n){
 if(peaksCache.has(src))return peaksCache.get(src);
 try{actx=actx||new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100);const buf=src instanceof ArrayBuffer?src:await (await fetch(src)).arrayBuffer();const a=await actx.decodeAudioData(buf.slice?buf.slice(0):buf);const d=a.getChannelData(0),step=Math.floor(d.length/n),out=[];for(let i=0;i<n;i++){let m=0;for(let j=i*step;j<(i+1)*step;j+=16){const v=Math.abs(d[j]);if(v>m)m=v;}out.push(m);}const mx=Math.max(...out)||1;for(let i=0;i<out.length;i++)out[i]/=mx;if(typeof src==='string')peaksCache.set(src,out);return out;}catch(e){return null;}
}
const players=[];
function player(host,src,meta){
 const audio=new Audio();audio.preload='metadata';audio.src=src;audio.crossOrigin='anonymous';
 const box=el('div','player');const btn=el('button','pbtn','▶');btn.setAttribute('aria-label','Play');
 const wave=el('canvas','wave');wave.height=56;const time=el('span','ptime','0:00 / --:--');
 box.append(btn,wave,time);host.append(box);
 let pk=null;const draw=()=>{const W=wave.clientWidth||400,H=56,dpr=window.devicePixelRatio||1;wave.width=W*dpr;wave.height=H*dpr;const g=wave.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,W,H);const n=pk?pk.length:120,p=audio.duration?audio.currentTime/audio.duration:0;
  for(let i=0;i<n;i++){const v=pk?Math.max(.04,pk[i]):.12,x=i/n*W,w=Math.max(1,W/n-1),h=v*(H-6);g.fillStyle=i/n<p?'#ff6b3d':'rgba(255,255,255,.28)';g.fillRect(x,(H-h)/2,w,h);}};
 peaks(src,160).then(p=>{pk=p;draw();});
 audio.addEventListener('loadedmetadata',()=>{time.textContent='0:00 / '+fmtT(audio.duration);draw();});
 audio.addEventListener('timeupdate',()=>{time.textContent=fmtT(audio.currentTime)+' / '+fmtT(audio.duration);draw();});
 audio.addEventListener('ended',()=>{btn.textContent='▶';btn.setAttribute('aria-label','Play');});
 audio.addEventListener('error',()=>{time.textContent='file not available';});
 btn.onclick=()=>{if(audio.paused){players.forEach(a=>{if(a!==audio)a.pause();});audio.play();btn.textContent='❚❚';btn.setAttribute('aria-label','Pause');if(meta&&meta.city&&window.HA&&window.HA.byName&&window.HA.byName.has(meta.city))window.HA.select(meta.city);}else{audio.pause();btn.textContent='▶';btn.setAttribute('aria-label','Play');}};
 audio.addEventListener('pause',()=>{btn.textContent='▶';});
 wave.addEventListener('click',e=>{if(!audio.duration)return;const r=wave.getBoundingClientRect();audio.currentTime=(e.clientX-r.left)/r.width*audio.duration;draw();});
 players.push(audio);window.addEventListener('resize',draw);
 return audio;
}
fetch('sonifications/tracks.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{tracks:[]}).catch(()=>({tracks:[]})).then(j=>{
 const host=$('tracks');host.replaceChildren();const list=(j&&Array.isArray(j.tracks))?j.tracks:[];
 if(!list.length){const e=el('div','tracks-empty');e.append(el('div','tracks-empty-t','Coming soon'),el('p','small','The Vert team is composing its own sonifications of these data. They will appear here, next to the generative sketch below.'));host.append(e);return;}
 for(const t of list){const src=safe(t.file||t.url,'sonifications/');if(!src)continue;
  const card=el('article','track');
  const cov=safe(t.cover,'sonifications/');if(cov){const im=el('img','track-cover');im.src=cov;im.alt='';card.append(im);}
  const body=el('div','track-body');body.append(el('h4',null,t.title||'Untitled'));
  const meta=[t.artists,t.date].filter(Boolean).join(' · ');if(meta)body.append(el('div','track-meta',meta));
  if(t.data)body.append(el('div','track-data','Data: '+t.data));
  if(t.description)body.append(el('p',null,t.description));
  card.append(body);const ph=el('div','track-player');card.append(ph);player(ph,src,t);
  if(t.city){const b=el('button','btn btn-small','Show '+t.city+' on the globe');b.onclick=()=>{if(window.HA&&window.HA.byName&&window.HA.byName.has(t.city)){window.HA.select(t.city);$('explore').scrollIntoView({behavior:'smooth'});}};body.append(b);}
  host.append(card);}
});
// local preview: the file never leaves the device
const inp=$('local-file'),drop=$('drop');let localURL=null;
const useFile=f=>{if(!f||!/^audio\//.test(f.type))return;if(localURL)URL.revokeObjectURL(localURL);localURL=URL.createObjectURL(f);const h=$('local-player');h.replaceChildren(el('div','track-meta',f.name));f.arrayBuffer().then(buf=>{peaksCache.delete(localURL);});player(h,localURL,null);};
inp.addEventListener('change',()=>useFile(inp.files[0]));
['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over');}));
drop.addEventListener('drop',e=>useFile(e.dataTransfer.files[0]));
})();
