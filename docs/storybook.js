import authored from './book-pages.js';
import {paginate} from './pagination.js';

const binding=document.querySelector('#binding'), holder=document.querySelector('#spread-holder');
const back=document.querySelector('#previous-page'), next=document.querySelector('#next-page'), count=document.querySelector('#page-number');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let pages=[], current=-1, changing=false, activeGame=null, generation=0, drag=null, pendingTarget=null;
const html=s=>s.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const idToIndex=id=>pages.findIndex(p=>p.id===id);
function render(pg){
 const spread=document.createElement('section');
 spread.className='book-spread '+(pg.kind==='cover'?'cover-spread':'paper-spread')+(pg.kind==='game'?' game-spread':'');
 spread.dataset.chapter=pg.key;
 spread.dataset.leaf=pg.id;
 spread.dataset.kind=pg.kind;
 spread.setAttribute('aria-label',pg.title);
 const illustration=pg.kind==='cover'
   ? '<div class="cover-frame"><img src="assets/frogforestdev-emblem.png" alt="FrogForestDev’s cloaked frog"></div><p class="cover-imprint">A FROGFORESTDEV STORYBOOK</p>'
   : pg.art
   ? '<p class="art-label">'+html(pg.label)+'</p><div class="art-frame '+(['magpie','foxfire'].includes(pg.key)?'icon-frame':'')+'"><img src="'+html(pg.art)+'" alt="'+html(pg.alt)+'"></div><p class="art-caption">'+html(pg.caption)+'</p>'+(pg.creature||'')
   : pg.key==='about'
   ? '<p class="art-label">FROGFORESTDEV</p><img class="brand-banner" src="assets/frogforestdev-banner.webp" alt="FrogForestDev studio banner with a cloaked frog in the moonlit woods">'
   : '<p class="art-label">FROGFORESTDEV</p><div class="art-frame"><img src="assets/foxwood-scene.webp" alt="A path winds through the Foxwood village"></div><p class="art-caption">A good book has more than one way in.</p>';
 spread.innerHTML='<div class="leaf-art" data-swipe>'+illustration+'</div><div class="leaf-copy" role="region" aria-label="Page text"><p class="leaf-tag">'+html(pg.tag)+(pg.continuation?' · Continued':'')+'</p><h1 tabindex="-1">'+html(pg.title)+'</h1><div class="leaf-body">'+pg.content+'</div></div>';
 return spread;
}
function copyFace(node,className){
 const copy=node.cloneNode(true);
 copy.classList.add(...className.split(' '));
 const spread = node.closest('.book-spread');
 // Animated leaves leave the live spread. Carry their chapter styling with them.
 if (spread?.dataset.chapter) copy.dataset.chapter=spread.dataset.chapter;
 if (spread?.classList.contains('cover-spread')) copy.classList.add('face-cover');
 if (spread?.classList.contains('game-spread') && node.classList.contains('leaf-copy')) copy.classList.add('face-game');
 copy.setAttribute('aria-hidden','true'); copy.inert=true;
 for(const game of copy.querySelectorAll('[data-real-game]'))game.replaceChildren();
 for(const el of copy.querySelectorAll('[id]'))el.removeAttribute('id');
 return copy;
}
function turn(oldSpread,newSpread,forward){
 const layer=document.createElement('div');
 layer.className='turn-stage '+(forward?'turn-forward':'turn-back');
 layer.setAttribute('aria-hidden','true');layer.inert=true;
 const sheet=document.createElement('div');sheet.className='turn-sheet';
 const oldLeft=oldSpread.querySelector('.leaf-art'), oldRight=oldSpread.querySelector('.leaf-copy');
 const newLeft=newSpread.querySelector('.leaf-art'), newRight=newSpread.querySelector('.leaf-copy');
 if(matchMedia('(max-width: 740px)').matches){
  const oldMobile=copyFace(oldSpread,'turn-face turn-front');
  const nextMobile=copyFace(newSpread,'turn-face turn-reverse');
  sheet.append(oldMobile,nextMobile);
 }else{
  layer.append(copyFace(forward?oldLeft:oldRight,'turn-stationary'));
  sheet.append(copyFace(forward?oldRight:oldLeft,'turn-face turn-front'),copyFace(forward?newLeft:newRight,'turn-face turn-reverse'));
 }
 layer.append(sheet);binding.append(layer);
 return new Promise(resolve=>{
  const finish=()=>{if(!layer.isConnected)return;layer.remove();resolve();};
  sheet.addEventListener('animationend',finish,{once:true});
  setTimeout(finish,530);
 });
}
function openGame(spread,loadId){
 const mount=spread.querySelector('[data-real-game]');
 if(!mount)return;
 (async()=>{
  try{
   if(mount.dataset.realGame==='botanical'){
    const {createGame}=await import('./play/botanical/game.js');
    if(loadId!==generation)return;
    const host=document.createElement('div');
    host.className='botanical-game-host';
    mount.replaceChildren(host);
    const game=createGame(host,{instanceId:'storybook-greenhouse-'+loadId,chrome:'compact',storage:false,sound:false,patterns:true,level:1});
    activeGame=game;await game.ready;
   }else{
    const {mountMemory}=await import('./play/foxwood/host.js');
    if(loadId!==generation)return;
    mount.replaceChildren();await mountMemory(mount);
   }
  }catch(error){
   if(loadId!==generation)return;
   const p=document.createElement('p');p.setAttribute('role','status');p.textContent='This game could not open. Turn back and try this page again.';
   mount.replaceChildren(p);console.error(error);
  }
 })();
}
function setControls(){
 const pg=pages[current];
 back.disabled=current===0;next.disabled=current===pages.length-1;
 count.textContent=pg.kind==='cover'?'Cover':pg.id==='contents'?'Contents · '+current+' of '+(pages.length-1):'Page '+current+' of '+(pages.length-1);
 document.title=pg.id==='cover'?'FrogForestDev | The Storybook':pg.title+' | FrogForestDev';
}
async function go(index,{viaHistory=false,initial=false}={}){
 if(index<0||index>=pages.length||index===current)return;
 if(changing){pendingTarget={index,viaHistory};return;}
 const old=holder.querySelector('.book-spread'), forward=index>current;
 const pg=pages[index], spread=render(pg), loadId=++generation;
 spread.classList.toggle('large-print-leaf',Boolean(pg.overset));
 binding.style.setProperty('--overset',(pg.overset||0)+'px');
 activeGame?.destroy();activeGame=null;
 changing=true;current=index;
 holder.replaceChildren(spread);
 setControls();
 if(!viaHistory&&!initial){
  const url=new URL(location.href);url.hash=pg.id==='cover'?'':pg.id;
  history.pushState({book:pg.id},'',url);
 }
 if(!initial&&!reduced.matches){
  await turn(old,spread,forward);
 }
 changing=false;
 if(!initial)spread.querySelector('h1').focus({preventScroll:true});
 if(!initial&&binding.getBoundingClientRect().top < -40)binding.scrollIntoView({block:'start',behavior:'instant'});
 openGame(spread,loadId);
 if(pendingTarget){const pending=pendingTarget;pendingTarget=null;void go(pending.index,{viaHistory:pending.viaHistory});}
}
function fromHash(){
 const id=location.hash.slice(1)||'cover';
 const exact=idToIndex(id);
 if(exact>=0)return exact;
 const continuation=id.match(/^(.*)-leaf-(\d+)$/);
 if(continuation){
  const nearest=pages.reduce((best,p,i)=>p.baseId===continuation[1]&&p.start<=Number(continuation[2])?i:best,-1);
  if(nearest>=0)return nearest;
 }
 return 0;
}
addEventListener('popstate',()=>go(fromHash(),{viaHistory:true}));
addEventListener('hashchange',()=>go(fromHash(),{viaHistory:true}));
document.addEventListener('click',event=>{
 const control=event.target.closest('[data-go]');
 if(control){event.preventDefault();go(idToIndex(control.dataset.go));}
});
back.onclick=()=>go(current-1);next.onclick=()=>go(current+1);
document.addEventListener('keydown',event=>{
 if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.defaultPrevented||event.composedPath().some(x=>x.matches?.('input,textarea,select,[contenteditable],[data-real-game]')))return;
 if(event.key==='ArrowRight'){event.preventDefault();go(current+1);}
 if(event.key==='ArrowLeft'){event.preventDefault();go(current-1);}
});
holder.addEventListener('pointerdown',event=>{
 if(event.pointerType!=='touch'||!event.target.closest('[data-swipe]'))return;
 drag={x:event.clientX,y:event.clientY,id:event.pointerId};
});
holder.addEventListener('pointerup',event=>{
 if(!drag||drag.id!==event.pointerId)return;
 const dx=event.clientX-drag.x,dy=event.clientY-drag.y;drag=null;
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.35)go(current+(dx<0?1:-1));
});
holder.addEventListener('pointercancel',()=>{drag=null;});
function repaginate(){
 if(changing){clearTimeout(resizeTimer);resizeTimer=setTimeout(repaginate,150);return;}
 const reading=pages[current], prev=holder.querySelector('.book-spread'), focused=document.activeElement;
 pages=paginate(authored,holder,render);
 const index=reading ? pages.findLastIndex(p=>p.baseId===reading.baseId&&p.start<=reading.start) : fromHash();
 const selected=Math.max(0,index);
 if(reading&&pages[selected]?.id===reading.id&&pages[selected]?.content===reading.content){
  current=selected;setControls();return;
 }
 current=-1;
 void go(selected,{viaHistory:true,initial:true});
 if(prev?.contains(focused))holder.querySelector('h1')?.focus({preventScroll:true});
}
let resizeTimer;
function schedulePagination(){clearTimeout(resizeTimer);resizeTimer=setTimeout(repaginate,110);}
repaginate();
let lastSize=0;
new ResizeObserver(([entry])=>{
 const w=entry.contentRect.width;
 if(w!==lastSize){lastSize=w;schedulePagination();}
}).observe(binding);
addEventListener('resize',schedulePagination);
document.fonts?.ready.then(schedulePagination);

export {render};
