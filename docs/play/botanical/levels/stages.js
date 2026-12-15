export const DIFFICULTY_STAGES = Object.freeze([
  {from:1,to:4,colors:3,title:'First blooms'},
  {from:5,to:9,colors:4,title:'Growing roots'},
  {from:10,to:19,colors:5,title:'Wild garden'},
  {from:20,to:34,colors:6,title:'Botanical studies'},
  {from:35,to:54,colors:7,title:'Secret greenhouse'},
  {from:55,to:79,colors:8,title:'Master alchemist'},
  {from:80,to:109,colors:9,title:'Rare discoveries'},
  {from:110,to:1000000,colors:10,title:'Grand botanical collection'},
].map(s=>Object.freeze(s)));
export function getPreviousConfig(level){
  if(!Number.isSafeInteger(level)||level<1||level>1000000)throw new TypeError('Invalid level.');
  const index=DIFFICULTY_STAGES.findIndex(s=>level<=s.to),stage=DIFFICULTY_STAGES[index];
  const ramp=Math.min(1,(level-stage.from)/Math.min(stage.to-stage.from,29));
  const base=stage.colors===3?2:Math.floor((stage.colors-1)*1.5),maximum=Math.floor(stage.colors*1.5);
  return {stage:index+1,title:stage.title,colors:stage.colors,spares:2,vials:stage.colors+2,
    mixes:base+Math.floor(ramp*(maximum-base))};
}
