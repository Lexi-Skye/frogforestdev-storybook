import {CAPACITY,top,uniform,solved,clone,moveAmount,pour,boardComplexity} from './core/rules.js';
import {rng} from './levels/random.js';
import {campaignConfig} from './levels/progression.js';
import {buildPuzzle} from './levels/generator.js';
import {DIFFICULTY_STAGES,getPreviousConfig} from './levels/stages.js';
import {campaignConfig as campaignConfigV3} from './levels/progression-v3.js';
import {calibratedLevels} from './levels/calibrated.js';
export {CAPACITY,top,uniform,solved,clone,moveAmount,pour,boardComplexity} from './core/rules.js';
export const MAX_ESSENCES = 10;
export {DIFFICULTY_STAGES,getPreviousConfig} from './levels/stages.js';
export function getCampaignV3Config(level){const base=getPreviousConfig(level);return campaignConfigV3(level,base,DIFFICULTY_STAGES[base.stage-1]);}
export function getLevelConfig(level){const base=getPreviousConfig(level),config=campaignConfig(level,base,DIFFICULTY_STAGES[base.stage-1]);const measured=calibratedLevels[level]?.minimumMoves;return measured===undefined?config:{...config,minimumMoves:measured};}
export const classicConfig=()=>({stage:0,title:'Classic greenhouse',colors:5,spares:2,vials:7,mixes:0});
const levelCache=new Map(),knownSolutions=new Map();
const exactKey=board=>board.map(a=>a.join(',')).join('|');
function topRun(a){let n=0;for(let i=a.length-1;i>=0&&a[i]===top(a);i--)n++;return n;}
function construct(level,config,attempt){
  const random=rng(15919+level*763+attempt*9817),n=config.colors,buffer=n;
  const board=Array.from({length:n},(_,c)=>[c,c,c,c]).concat([[],[]]);
  let solution=[],last=[],firstStep=0;
  // A three-way exchange avoids stranding one lightly mixed vial when an
  // odd-sized collection reaches its most layered puzzles.
  if(n%2&&attempt%2&&config.mixes*2>3*(n-1)){
    const indices=Array.from({length:n},(_,i)=>i);
    for(let end=n-1;end>0;end--){const swap=Math.floor(random()*(end+1));[indices[end],indices[swap]]=[indices[swap],indices[end]];}
    const [i,j,k]=indices;
    board[buffer].push(...board[i].splice(-3));board[i].push(...board[j].splice(-3));
    board[j].push(...board[k].splice(-3));board[k].push(...board[buffer].splice(-3));
    solution=[[k,buffer],[j,k],[i,j],[buffer,i]];firstStep=1;
  }
  for(let step=firstStep;step<config.mixes;step++){
    const options=[];
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      if(top(board[i])===top(board[j]))continue;
      const max=Math.min(topRun(board[i])-1,topRun(board[j])-1);
      if(max<1)continue;
      // Mix untouched essences first; taking a large chunk leaves room for
      // later exchanges to build three- and four-layer mixtures.
      const fresh=Number(uniform(board[i]))+Number(uniform(board[j]));
      options.push({i,j,k:max,weight:fresh*30+max*3+(last.includes(i)&&last.includes(j)?-8:0)+random()*8});
    }
    if(!options.length)break;options.sort((a,b)=>b.weight-a.weight);
    const {i,j,k}=options[0];
    // Three reversible transfers exchange the top chunks through a spare.
    // The inverse is a legal solution by construction, never a blind shuffle.
    board[buffer].push(...board[i].splice(-k));
    board[i].push(...board[j].splice(-k));
    board[j].push(...board[buffer].splice(-k));
    solution=[[j,buffer],[i,j],[buffer,i],...solution];last=[i,j];
  }
  return {board,solution,complexity:boardComplexity(board)};
}
function levelData(level){
  if(levelCache.has(level))return levelCache.get(level);
  const config=getPreviousConfig(level);let best;
  for(let attempt=0;attempt<8;attempt++){
    const candidate=construct(level,config,attempt);
    const mixed=candidate.board.filter(a=>a.length&&!uniform(a)).length;
    const rating=mixed*100+candidate.complexity;
    if(!best||rating>best.rating)best={...candidate,rating,config};
  }
  levelCache.set(level,best);
  // Cache exact states on the guaranteed route. Hints can use the route
  // immediately, and the general solver still handles player deviations.
  const cursor=clone(best.board);
  best.solution.forEach((move,i)=>{knownSolutions.set(exactKey(cursor),best.solution.slice(i).map(m=>[...m]));pour(cursor,...move);});
  if(levelCache.size>24)levelCache.delete(levelCache.keys().next().value);
  while(knownSolutions.size>1600)knownSolutions.delete(knownSolutions.keys().next().value);
  return best;
}
// Keep the previous generator bit-for-bit for saved progressive-v2 attempts.
export function generatePrevious(level){return clone(levelData(level).board);}
export function getPreviousSolution(level){return levelData(level).solution.map(m=>[...m]);}
const campaignV3Cache=new Map();
function campaignV3Data(level){
  if(campaignV3Cache.has(level))return campaignV3Cache.get(level);
  const result=buildPuzzle(level,getCampaignV3Config(level));campaignV3Cache.set(level,result);
  const cursor=clone(result.board);
  result.solution.forEach((move,i)=>{knownSolutions.set(exactKey(cursor),result.solution.slice(i).map(m=>[...m]));pour(cursor,...move);});
  if(campaignV3Cache.size>24)campaignV3Cache.delete(campaignV3Cache.keys().next().value);
  while(knownSolutions.size>1600)knownSolutions.delete(knownSolutions.keys().next().value);
  return result;
}
export function generateCampaignV3(level){return clone(campaignV3Data(level).board);}
export function getCampaignV3Solution(level){return campaignV3Data(level).solution.map(m=>[...m]);}
const campaignCache=new Map();
function campaignData(level){
  if(campaignCache.has(level))return campaignCache.get(level);
  const config=getLevelConfig(level),entry=calibratedLevels[level];
  const result=entry?{board:clone(entry.board),solution:entry.solution.map(m=>[...m]),config}:buildPuzzle(level,config);
  campaignCache.set(level,result);const cursor=clone(result.board);
  result.solution.forEach((move,i)=>{knownSolutions.set(exactKey(cursor),result.solution.slice(i).map(m=>[...m]));pour(cursor,...move);});
  if(campaignCache.size>24)campaignCache.delete(campaignCache.keys().next().value);
  while(knownSolutions.size>1600)knownSolutions.delete(knownSolutions.keys().next().value);
  return result;
}
export function generate(level){return clone(campaignData(level).board);}
export function getLevelSolution(level){return campaignData(level).solution.map(m=>[...m]);}
export function generateLegacy(level) {
  const random = rng(31991 + level * 763), colors = 5;
  let board = Array.from({length:colors}, (_,c) => [c,c,c,c]).concat([[],[]]);
  let last = [-1,-1];
  for (let step = 0; step < 110 + Math.min(level,30) * 3; step++) {
    const choices = [];
    for (let i = 0; i < board.length; i++) {
      const a = board[i]; if (!a.length) continue;
      let run = 0; for (let k = a.length - 1; k >= 0 && a[k] === top(a); k--) run++;
      const max = run === a.length ? run : run - 1;
      for (let j = 0; j < board.length; j++) {
        if (i === j || board[j].length === 4 || top(board[j]) === top(a) || (i === last[1] && j === last[0])) continue;
        for (let n = 1; n <= Math.min(max, 4 - board[j].length); n++) choices.push([i,j,n]);
      }
    }
    if (!choices.length) break;
    const [i,j,n] = choices[Math.floor(random()*choices.length)];
    board[j].push(...board[i].splice(-n)); last=[i,j];
  }
  // Keep the initial empty vessels together, as a clear invitation to experiment.
  board.sort((a,b) => Number(!a.length)-Number(!b.length));
  return board;
}
function knownRoute(board){
  const exact=knownSolutions.get(exactKey(board));if(exact)return exact.map(m=>[...m]);
  // An extra empty vessel does not invalidate a known solution. Project it
  // out and map the original vial indices back into the enlarged board.
  for(let removed=0;removed<board.length;removed++){
    if(board[removed].length)continue;
    const route=knownSolutions.get(exactKey(board.filter((_,i)=>i!==removed)));
    if(route)return route.map(move=>move.map(i=>i>=removed?i+1:i));
  }
  return null;
}
export function solve(initial, limit = 180000) {
  const known=knownRoute(initial);if(known)return known;
  const board = clone(initial), seen = new Set(), path = []; let nodes = 0;
  function visit(depth) {
    if (solved(board)) return [...path];
    if (depth > 180 || ++nodes > limit) return null;
    const suffix=knownRoute(board);if(suffix)return [...path,...suffix];
    const key = board.map(a=>a.join(',')).sort().join('|');
    if (seen.has(key)) return null; seen.add(key);
    const options=[];
    for(let i=0;i<board.length;i++) {
      if (!board[i].length || (board[i].length===4 && uniform(board[i]))) continue;
      let emptyTried=false;
      for(let j=0;j<board.length;j++) {
        const n=moveAmount(board,i,j); if(!n)continue;
        if(!board[j].length) { if(uniform(board[i]) || emptyTried)continue; emptyTried=true; }
        options.push({i,j,n,score:(board[j].length ? 10 : 0)+(board[j].length+n===4?5:0)+(n===board[i].length?3:0)});
      }
    }
    options.sort((a,b)=>b.score-a.score);
    for(const {i,j,n} of options) {
      const moved=board[i].splice(-n); board[j].push(...moved); path.push([i,j]);
      const result=visit(depth+1);
      path.pop(); board[j].splice(-n); board[i].push(...moved);
      if(result)return result;
    }
    return null;
  }
  return visit(0);
}
