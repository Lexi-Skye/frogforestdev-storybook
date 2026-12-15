import {createOverlay} from './overlay.js';
import {pourGeometry,vialPoint,streamPath} from './geometry.js';
import {liquidMarkup,transferFrame} from '../artwork/liquid.js';
import {colors} from '../artwork/palette.js';

export function cloneVial(node,className){
  const ghost=node.cloneNode(true);
  ['data-vial','aria-label','aria-pressed','aria-describedby'].forEach(a=>ghost.removeAttribute(a));
  ghost.setAttribute('aria-hidden','true');ghost.tabIndex=-1;ghost.className=`vial ${className}`;
  ghost.innerHTML=ghost.innerHTML.replace(/(clip|glass|shine|brass|liquid)(\d+)/g,'ghost-$1$2');
  ghost.querySelector('.vial-label')?.remove();return ghost;
}
export function createEffects(root){
  const document=root.ownerDocument,win=document.defaultView,overlay=createOverlay(root),abort=new AbortController();
  const nodes=new Set(),animations=new Set(),timers=new Set(),frames=new Map(),restorers=new Set();
  let epoch=0,disposed=false,transferring=false,activeGeometry;
  const reduced=()=>win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const append=node=>{nodes.add(node);overlay.element.append(node);return node;};
  const remove=node=>{node.remove();nodes.delete(node);};
  const later=(fn,ms)=>{const id=win.setTimeout(()=>{timers.delete(id);if(!disposed)fn();},ms);timers.add(id);return id;};
  async function animate(node,keyframes,options){
    if(disposed)return false;const token=epoch,a=node.animate(keyframes,options);animations.add(a);
    try{await a.finished;return token===epoch&&!disposed;}catch{return false;}finally{animations.delete(a);}
  }
  function progress(duration,update){
    const token=epoch;return new Promise(resolve=>{
      let start,id;
      const tick=now=>{
        frames.delete(id);if(disposed||epoch!==token){resolve(false);return;}
        start??=now;const t=Math.min(1,(now-start)/duration);update(t);
        if(t===1){resolve(true);return;}id=win.requestAnimationFrame(tick);frames.set(id,resolve);
      };
      id=win.requestAnimationFrame(tick);frames.set(id,resolve);
    });
  }
  async function animatePour(fromNode,toNode,transfer,offset={},cues={}){
    if(disposed)return false;
    if(reduced()){cues.onSettle?.();return true;}
    const token=epoch,sourceTransform=fromNode.style.transform,targetTransform=toNode.style.transform;
    const initialMouth=overlay.point(vialPoint(fromNode.getBoundingClientRect()));
    fromNode.style.transform='none';toNode.style.transform=win.getComputedStyle(toNode).transform;
    const from=overlay.rect(fromNode.getBoundingClientRect()),to=overlay.rect(toNode.getBoundingClientRect());
    activeGeometry={fromNode,toNode,from:fromNode.getBoundingClientRect(),to:toNode.getBoundingClientRect(),width:win.innerWidth,height:win.innerHeight};
    const viewport=overlay.rect({left:0,top:0,width:win.innerWidth,height:win.innerHeight});
    const g=pourGeometry(from,to,viewport),sourceMouth=vialPoint(from),m=overlay.metrics();
    const startMouth=offset.mouth?overlay.point(offset.mouth):{x:initialMouth.x+(offset.x??0)/m.sx,y:initialMouth.y+(offset.y??0)/m.sy};
    const start=`translate(${startMouth.x-sourceMouth.x}px,${startMouth.y-sourceMouth.y}px) rotate(${offset.angle??0}deg)`;
    const tilt=`translate(${g.dx}px,${g.dy}px) rotate(${g.angle}deg)`,ghost=cloneVial(fromNode,'pour-ghost');
    ghost.style.transformOrigin=`${g.pivot.x}px ${g.pivot.y}px`;ghost.style.transform=start;overlay.place(ghost,from);nodes.add(ghost);
    const sourceLiquid=ghost.querySelector('.liquid-contents'),targetLiquid=toNode.querySelector('.liquid-contents');
    const originalTarget=targetLiquid.innerHTML,originalPourColor=toNode.style.getPropertyValue('--pour-color');
    const fromId=Number(fromNode.dataset.vial),toId=Number(toNode.dataset.vial),color=colors[transfer.essence].hex;
    const targetLayers=[...transfer.toLayers,...Array(transfer.amount).fill(transfer.essence)];
    const ns='http://www.w3.org/2000/svg',stream=document.createElementNS(ns,'svg');stream.classList.add('pour-stream-svg');
    stream.setAttribute('viewBox',`0 0 ${overlay.element.clientWidth||viewport.width} ${overlay.element.clientHeight||viewport.height}`);
    stream.innerHTML=`<path class="stream-body" d="${streamPath(g.streamStart,g.streamEnd)}" stroke="${color}"/><path class="stream-highlight" d="${streamPath(g.streamStart,g.streamEnd)}"/>${Array.from({length:3},(_,i)=>`<circle class="stream-drop" r="${1.1+i*.3}" fill="${color}"/>`).join('')}`;
    stream.dataset.target=String(toId);stream.dataset.startX=String(g.streamStart.x);stream.dataset.startY=String(g.streamStart.y);stream.dataset.endX=String(g.streamEnd.x);stream.dataset.endY=String(g.streamEnd.y);
    const path=stream.querySelector('.stream-body'),drops=[...stream.querySelectorAll('.stream-drop')];
    let stopSound;
    const restore=()=>{
      stopSound?.();stopSound=undefined;remove(ghost);remove(stream);
      fromNode.classList.remove('drag-origin');toNode.classList.remove('is-receiving');
      fromNode.style.transform=sourceTransform;toNode.style.transform=targetTransform;
      targetLiquid.innerHTML=originalTarget;
      if(originalPourColor)toNode.style.setProperty('--pour-color',originalPourColor);else toNode.style.removeProperty('--pour-color');
    };
    restorers.add(restore);transferring=true;fromNode.classList.add('drag-origin');
    try{
      if(!await animate(ghost,[{transform:start},{transform:tilt}],{duration:310,fill:'forwards',easing:'cubic-bezier(.22,.8,.25,1)'}))return false;
      if(token!==epoch)return false;
      append(stream);toNode.classList.add('is-receiving');toNode.style.setProperty('--pour-color',color);
      const duration=440+transfer.amount*110;stopSound=cues.onFlowStart?.({duration});
      const length=path.getTotalLength();
      const flowed=await progress(duration,t=>{
        const frame=transferFrame(transfer.fromLayers.length,transfer.toLayers.length,transfer.amount,t);
        const wave=Math.sin(t*Math.PI*5)*(1-t)*1.5;
        sourceLiquid.innerHTML=liquidMarkup(transfer.fromLayers,`ghost-liquid${fromId}`,transfer.patterns,frame.fromUnits,{bubbles:false,slosh:wave,outflow:t>.02&&t<.97?Math.sign(g.angle):0});
        targetLiquid.innerHTML=liquidMarkup(targetLayers,toId,transfer.patterns,frame.toUnits,{bubbles:false,slosh:wave,inflow:t>.02&&t<.97});
        stream.style.opacity=String(Math.min(1,t*12,(1-t)*12));
        drops.forEach((drop,i)=>{const p=path.getPointAtLength(((t*3+i/3)%1)*length);drop.setAttribute('cx',p.x);drop.setAttribute('cy',p.y);});
      });
      stopSound?.();stopSound=undefined;
      if(!flowed||token!==epoch)return false;remove(stream);
      if(!await animate(ghost,[{transform:tilt},{transform:'translate(0,0) rotate(0deg)'}],{duration:285,fill:'forwards',easing:'cubic-bezier(.45,0,.4,1)'}))return false;
      cues.onSettle?.();return true;
    }finally{transferring=false;activeGeometry=undefined;restorers.delete(restore);restore();}
  }
  function burst(node){
    if(reduced()||!node.isConnected)return;const r=overlay.rect(node.getBoundingClientRect());
    for(let k=0;k<20;k++){
      const s=document.createElement('span');s.className='gold-sparkle';s.textContent=k%3?'✦':'✧';
      const angle=k*Math.PI*2/20,radius=24+(k%4)*13;
      Object.assign(s.style,{left:`${r.left+r.width/2}px`,top:`${r.top+r.height*.36}px`,'--dx':`${Math.cos(angle)*radius}px`,'--dy':`${Math.sin(angle)*radius-18}px`,'--delay':`${k%4*.025}s`});
      append(s);later(()=>remove(s),1500);
    }
  }
  async function completeVial(node,cues={}){
    if(disposed||!node?.isConnected)return;const token=epoch;
    node.classList.add('just-completed');later(()=>node.classList.remove('just-completed'),1700);
    const stopper=node.querySelector('.stopper');
    if(reduced()||!stopper){cues.onSeal?.();cues.onBloom?.();return;}
    later(()=>{if(token===epoch&&node.isConnected)cues.onSeal?.();},350);
    const seated=await animate(stopper,[{transform:'translateY(-28px) rotate(-5deg)',opacity:0},{transform:'translateY(-8px) rotate(-1deg)',opacity:1,offset:.55},{transform:'translateY(1.2px) rotate(0deg)',opacity:1,offset:.78},{transform:'translateY(0) rotate(0deg)',opacity:1}],{duration:460,fill:'both',easing:'cubic-bezier(.25,.7,.3,1)'});
    if(!seated||token!==epoch||!node.isConnected)return;
    burst(node);cues.onBloom?.();
  }
  function celebrate(palette){
    if(reduced())return;
    for(let i=0;i<24;i++){
      const petal=document.createElement('i');petal.className='petal';
      Object.assign(petal.style,{left:`${Math.random()*100}%`,animationDelay:`${Math.random()*.65}s`,background:palette[i%palette.length].hex});
      append(petal);later(()=>remove(petal),4000);
    }
  }
  function cancel(){
    epoch++;timers.forEach(id=>win.clearTimeout(id));timers.clear();animations.forEach(a=>a.cancel());animations.clear();
    frames.forEach((resolve,id)=>{win.cancelAnimationFrame(id);resolve(false);});frames.clear();
    restorers.forEach(fn=>fn());restorers.clear();nodes.forEach(n=>n.remove());nodes.clear();
    root.querySelectorAll('.just-completed,.drag-origin,.is-receiving').forEach(n=>n.classList.remove('just-completed','drag-origin','is-receiving'));
  }
  const geometryChanged=()=>{
    if(!transferring||!activeGeometry)return;
    const moved=(node,rect)=>{if(!node.isConnected)return true;const now=node.getBoundingClientRect();return ['left','top','width','height'].some(key=>Math.abs(now[key]-rect[key])>.75);};
    // Focus can dispatch a queued scroll event after its geometry was already
    // measured. Cancel only if an anchor actually moved, not for that event.
    if(win.innerWidth!==activeGeometry.width||win.innerHeight!==activeGeometry.height||moved(activeGeometry.fromNode,activeGeometry.from)||moved(activeGeometry.toNode,activeGeometry.to))cancel();
  };
  win.addEventListener('scroll',geometryChanged,{capture:true,signal:abort.signal});win.addEventListener('resize',geometryChanged,{signal:abort.signal});
  return {animatePour,completeVial,celebrate,cancel,destroy(){disposed=true;abort.abort();cancel();overlay.destroy();}};
}
