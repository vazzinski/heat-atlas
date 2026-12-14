// Open and close single chapters and sections, so readers can jump around without scrolling through everything.
(function(){
'use strict';
const KEY="ha-open-v2";
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}');}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(e){}};
// default state: first chapter and the listening lab open, the rest closed
const DEFAULT={ch1:true,listen:true};
const items=[];
let idx=null;

function setup(target,heading,label){
 const id=target.id;
 // top-level ancestor of the heading inside the target
 let top=heading;while(top.parentElement!==target)top=top.parentElement;
 const hide=[];
 let n=top.nextElementSibling;while(n){hide.push(n);n=n.nextElementSibling;}
 let h=heading;while(h!==top){let s=h.nextElementSibling;while(s){hide.push(s);s=s.nextElementSibling;}h=h.parentElement;}
 const btn=document.createElement('button');btn.type='button';btn.className='fold-btn';btn.setAttribute('aria-controls',id);
 btn.innerHTML='<span class="fold-chev" aria-hidden="true">▸</span><span class="fold-lab"></span>';
 heading.classList.add('fold-h');heading.prepend(btn);
 const it={id,target,hide,btn,label,open:true};
 heading.addEventListener('click',e=>{if(e.target.closest('a,select,input'))return;toggle(it,!it.open,true);});
 items.push(it);
 toggle(it,id in saved?saved[id]:!!DEFAULT[id],false);
}
function toggle(it,open,user){
 it.open=open;it.target.classList.toggle('folded',!open);
 for(const el of it.hide)el.classList.toggle('fold-hidden',!open);
 it.btn.setAttribute('aria-expanded',open);it.btn.querySelector('.fold-lab').textContent=open?'close':'open';
 if(user){saved[it.id]=open;save();}
 if(open)requestAnimationFrame(()=>window.dispatchEvent(new Event('resize'))); // charts drawn while hidden need their width
 syncIndex();
}
function openById(id){const it=items.find(x=>x.id===id);if(it&&!it.open)toggle(it,true,true);}

// chapters of the story
document.querySelectorAll('#story .chapter').forEach(a=>{const h=a.querySelector('h2');if(h)setup(a,h,h.textContent);});
// whole sections (Explore stays always open)
['listen','data','method','sources'].forEach(id=>{const s=document.getElementById(id);if(!s)return;const h=s.querySelector('h2.sec-title');if(h)setup(s,h,h.textContent);});

// chapter index at the top of the story, with open-all / close-all
const story=document.getElementById('story');
if(false&&story){ // chapter index bar removed on request
 idx=document.createElement('nav');idx.className='ch-index';idx.setAttribute('aria-label','Chapters');
 const t=document.createElement('span');t.className='ch-index-t';t.textContent='Chapters';idx.append(t);
 items.filter(i=>i.target.classList.contains('chapter')).forEach((it,k)=>{
  const b=document.createElement('button');b.type='button';b.className='ch-chip';b.dataset.id=it.id;
  b.innerHTML='<b>'+(k+1)+'</b> <span></span>';b.querySelector('span').textContent=it.label.replace(/:\s*$/,'').trim();
  b.addEventListener('click',()=>{toggle(it,true,true);it.target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
  idx.append(b);});
 const all=document.createElement('button');all.type='button';all.className='ch-all';all.textContent='Open all';all.addEventListener('click',()=>items.filter(i=>i.target.classList.contains('chapter')).forEach(i=>toggle(i,true,true)));
 const none=document.createElement('button');none.type='button';none.className='ch-all';none.textContent='Close all';none.addEventListener('click',()=>items.filter(i=>i.target.classList.contains('chapter')).forEach(i=>toggle(i,false,true)));
 idx.append(all,none);story.prepend(idx);
}
function syncIndex(){if(!idx)return;idx.querySelectorAll('.ch-chip').forEach(b=>{const it=items.find(i=>i.id===b.dataset.id);b.classList.toggle('on',!!(it&&it.open));});}
syncIndex();

// a link to a closed section or chapter opens it first
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const id=a.getAttribute('href').slice(1);
 const it=items.find(i=>i.id===id);if(it&&!it.open){toggle(it,true,true);}});
if(location.hash)openById(location.hash.slice(1));

// back to top
const up=document.createElement('a');up.href='#top';up.className='to-top';up.setAttribute('aria-label','Back to top');up.textContent='↑';document.body.append(up);
const onScroll=()=>up.classList.toggle('on',window.scrollY>900);window.addEventListener('scroll',onScroll,{passive:true});onScroll();
})();
