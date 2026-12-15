// Garden growth is derived from the existing, persistent reward ledger.
// No timers, purchases, or new save fields are required.
export const habitats = Object.freeze([
  {id:'seedling',name:'The Seedling House',threshold:0,description:'A little sunlight. A place to begin.',symbol:'❧'},
  {id:'fern',name:'The Fern Conservatory',threshold:6,description:'Green fronds unfurl beneath the glass.',symbol:'❦'},
  {id:'moon',name:'The Moonlit Garden',threshold:24,description:'Silver leaves and flowers that love the night.',symbol:'☾'},
  {id:'sun',name:'The Sun Pavilion',threshold:60,description:'A golden sanctuary, grown one drop at a time.',symbol:'☼'},
]);
export const PORTRAIT_BLOOMS=5;
export const portraitProgress=count=>({unlocked:count>=5,remaining:Math.max(0,5-count),fraction:Math.min(1,count/5)});
export function gardenProgress(rewards){
  const counts=Array(10).fill(0);
  rewards.forEach(id=>{const essence=Number(id.split(':')[1]);if(essence>=0&&essence<10)counts[essence]++;});
  const blooms=rewards.length,index=habitats.reduce((best,h,i)=>blooms>=h.threshold?i:best,0);
  const habitat=habitats[index],next=habitats[index+1]??null;
  return {blooms,counts,portraitThreshold:5,portraits:counts.flatMap((n,i)=>n>=5?[i]:[]),species:counts.filter(Boolean).length,habitat,next,
    remaining:next?next.threshold-blooms:0,
    fraction:next?(blooms-habitat.threshold)/(next.threshold-habitat.threshold):1,
    unlocked:habitats.filter(h=>blooms>=h.threshold).map(h=>h.id)};
}
export const growthName=count=>count>=20?'Flourishing':count>=8?'Flowering':count>=3?'Growing':count>=1?'First bloom':'Seedling';
