// Vial SVG geometry shared by the artwork and the transfer animation.
export const VIAL = Object.freeze({width:100,height:230,mouthX:50,mouthY:40,lipRadius:12,bottom:186,layerHeight:27});
export function viewportFor(rect){
  const scale=Math.min(rect.width/VIAL.width,rect.height/VIAL.height);
  return {scale,x:rect.left+(rect.width-VIAL.width*scale)/2,y:rect.top+(rect.height-VIAL.height*scale)/2};
}
export function vialPoint(rect,x=VIAL.mouthX,y=VIAL.mouthY){const v=viewportFor(rect);return {x:v.x+x*v.scale,y:v.y+y*v.scale};}
export function rotatePoint(point,pivot,angle){const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),x=point.x-pivot.x,y=point.y-pivot.y;return {x:pivot.x+x*c-y*s,y:pivot.y+x*s+y*c};}
export function pourGeometry(source,target,viewport={left:0,top:0,width:1200,height:900}){
  const pivot=vialPoint(source),entry=vialPoint(target),scale=viewportFor(source).scale;
  function candidate(sign){
    const angle=sign*106,lip=vialPoint(source,VIAL.mouthX+sign*VIAL.lipRadius,VIAL.mouthY);
    const rotatedLip=rotatePoint(lip,pivot,angle);
    const start={x:entry.x-sign*Math.max(10,scale*16),y:entry.y-Math.max(17,scale*23)};
    const dx=start.x-rotatedLip.x,dy=start.y-rotatedLip.y;
    const corners=[[source.left,source.top],[source.left+source.width,source.top],[source.left,source.top+source.height],[source.left+source.width,source.top+source.height]].map(([x,y])=>rotatePoint({x,y},pivot,angle)).map(p=>({x:p.x+dx,y:p.y+dy}));
    const left=Math.min(...corners.map(p=>p.x)),right=Math.max(...corners.map(p=>p.x)),top=Math.min(...corners.map(p=>p.y));
    const overflow=Math.max(0,viewport.left-left)+Math.max(0,right-viewport.left-viewport.width)+Math.max(0,viewport.top-top)*.5;
    const preferred=source.left<target.left?1:-1;
    return {angle,dx,dy,pivot:{x:pivot.x-source.left,y:pivot.y-source.top},streamStart:start,streamEnd:{x:entry.x,y:entry.y+viewportFor(target).scale*8},entry,scale,score:overflow+(sign===preferred?0:.01)};
  }
  return [candidate(1),candidate(-1)].sort((a,b)=>a.score-b.score)[0];
}
export function streamPath(start,end){const h=Math.max(8,end.y-start.y);return `M ${start.x} ${start.y} C ${start.x} ${start.y+h*.35}, ${end.x} ${end.y-h*.3}, ${end.x} ${end.y}`;}
