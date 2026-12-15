import {cloneVial} from '../animations/effects.js';
import {createOverlay} from '../animations/overlay.js';
import {vialPoint} from '../animations/geometry.js';

export function installDrag({root,container,canStart,canPour,onDrop,onCancel,onMessage,onLift}){
  let drag;const abort=new AbortController(),options={signal:abort.signal},doc=root.ownerDocument;
  const shell=root.querySelector('.game-shell');
  const overlay=createOverlay(root);
  function targetAt(x,y,from){
    const direct=root.elementFromPoint(x,y)?.closest('[data-vial]');
    if(direct&&container.contains(direct)&&Number(direct.dataset.vial)!==from)return direct;
    return [...container.querySelectorAll('[data-vial]')].find(n=>{
      const r=n.getBoundingClientRect();return Number(n.dataset.vial)!==from&&x>=r.left-8&&x<=r.right+8&&y>=r.top-12&&y<=r.bottom+12;
    });
  }
  function clean(){
    if(!drag)return;const old=drag;drag=null;
    old.ghost?.remove();old.node.classList.remove('drag-origin');
    container.querySelectorAll('.drop-valid,.drop-invalid').forEach(n=>n.classList.remove('drop-valid','drop-invalid'));
    if(container.hasPointerCapture(old.id))container.releasePointerCapture(old.id);
    shell.classList.remove('is-dragging');
  }
  container.addEventListener('pointerdown',e=>{
    const node=e.target.closest('[data-vial]');if(drag||!node||e.button!==0||!e.isPrimary)return;
    const from=Number(node.dataset.vial);if(!canStart(from))return;
    drag={id:e.pointerId,node,from,x:e.clientX,y:e.clientY,moved:false};container.setPointerCapture(e.pointerId);e.preventDefault();
  },options);
  container.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<7)return;
    if(!drag.moved){
      drag.moved=true;const r=overlay.rect(drag.node.getBoundingClientRect());drag.ghost=cloneVial(drag.node,'drag-ghost');
      const mouth=vialPoint(r);drag.ghost.style.transformOrigin=`${mouth.x-r.left}px ${mouth.y-r.top}px`;
      overlay.place(drag.ghost,r);drag.node.classList.add('drag-origin');shell.classList.add('is-dragging');onLift();
    }
    const m=overlay.metrics();drag.angle=Math.max(-10,Math.min(10,dx*.045));
    drag.ghost.style.transform=`translate(${dx/m.sx}px,${(dy-10)/m.sy}px) rotate(${drag.angle}deg)`;
    const target=targetAt(e.clientX,e.clientY,drag.from);
    container.querySelectorAll('.drop-valid,.drop-invalid').forEach(n=>n.classList.remove('drop-valid','drop-invalid'));
    if(target){const valid=canPour(drag.from,Number(target.dataset.vial));target.classList.add(valid?'drop-valid':'drop-invalid');onMessage(valid?'Release to pour into the glowing vial.':'This vial needs room and a matching top essence.',!valid);}
    else onMessage('Drag over another vial, then release to pour.');
  },options);
  container.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {from,moved}=drag,target=moved?targetAt(e.clientX,e.clientY,from):null;
    const to=target?Number(target.dataset.vial):null,offset={x:e.clientX-drag.x,y:e.clientY-drag.y-10,angle:drag.angle??0};
    const matrix=drag.ghost?.querySelector('svg')?.getScreenCTM();
    if(matrix)offset.mouth={x:matrix.a*50+matrix.c*40+matrix.e,y:matrix.b*50+matrix.d*40+matrix.f};
    clean();
    if(to!==null)onDrop(from,to,offset);else{onCancel();onMessage(moved?'Pour cancelled. Drag a vial onto another to try again.':'Hold and drag a vial onto another to pour.');}
  },options);
  const cancel=()=>{if(drag){clean();onCancel();onMessage('Pour cancelled. Your essences are safe.');}};
  container.addEventListener('pointercancel',cancel,options);container.addEventListener('lostpointercapture',cancel,options);
  root.addEventListener('keydown',e=>{if(e.key==='Escape')cancel();},options);
  doc.defaultView.addEventListener('blur',cancel,options);
  container.addEventListener('click',e=>{if(e.detail>0)e.preventDefault();},options);
  return {cancel,destroy(){clean();abort.abort();overlay.destroy();}};
}
