export const RECIPES=Object.freeze([
  Object.freeze({id:'petals',label:'Paired petals',cycle:2}),
  Object.freeze({id:'vines',label:'Winding vines',cycle:3}),
  Object.freeze({id:'canopy',label:'Woven canopy',cycle:4}),
]);
export function campaignConfig(level,base,range){
  const offset=level-range.from,span=Math.min(range.to-range.from,29),ramp=Math.min(1,offset/span);
  const floor=[3,6,8,11,14,17,20,23][base.stage-1],ceiling=[6,10,13,16,19,22,25,29][base.stage-1];
  const interlude=offset%5===4,study=offset%5===3;
  const standard=Math.round(floor+ramp*(ceiling-floor));
  // Interludes deliberately return to simpler bands instead of removing only
  // one or two boundaries. Deep studies use the available layering range.
  const interludeTarget=level<=19?base.colors+Math.floor(offset/5)%2:Math.min(2*base.colors-1,base.colors+1+Math.floor(ramp*base.colors*.4)+Math.floor(offset/5)%2);
  const target=interlude?interludeTarget:study?Math.min(3*base.colors,standard+3):standard;
  const recipe=RECIPES[level<=4?[1,0,1,2][level-1]:interlude?0:(offset+base.stage-1)%RECIPES.length];
  return {...base,targetComplexity:target,minComplexity:Math.max(base.colors,target-2),maxComplexity:target,
    recipe:recipe.id,recipeLabel:recipe.label,preferredCycle:recipe.cycle,
    pacing:interlude?'Gentle interlude':offset===0?'New growth':study?'Deep study':'Steady practice'};
}
