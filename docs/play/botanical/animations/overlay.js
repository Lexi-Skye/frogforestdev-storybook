// A shadow host may establish its own fixed-position containing block.
// Convert viewport coordinates to this layer, including uniformly scaled embeds.
export function createOverlay(root){
  const element=root.ownerDocument.createElement('div');element.className='alchemist-overlay';element.setAttribute('aria-hidden','true');root.append(element);
  function metrics(){const r=element.getBoundingClientRect();return {left:r.left,top:r.top,sx:r.width/(element.clientWidth||r.width||1)||1,sy:r.height/(element.clientHeight||r.height||1)||1};}
  function point(p){const m=metrics();return {x:(p.x-m.left)/m.sx,y:(p.y-m.top)/m.sy};}
  function rect(r){const m=metrics();return {left:(r.left-m.left)/m.sx,top:(r.top-m.top)/m.sy,width:r.width/m.sx,height:r.height/m.sy};}
  function place(node,r){Object.assign(node.style,{position:'absolute',left:`${r.left}px`,top:`${r.top}px`,width:`${r.width}px`,height:`${r.height}px`});element.append(node);}
  return {element,metrics,point,rect,place,destroy(){element.remove();}};
}
