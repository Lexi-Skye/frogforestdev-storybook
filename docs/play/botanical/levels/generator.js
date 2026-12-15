import {clone,top,uniform,pour,boardComplexity} from '../core/rules.js';
import {rng} from './random.js';

const key=board=>board.map(a=>a.join(',')).join('|');
function topRun(a){let n=0;for(let i=a.length-1;i>=0&&a[i]===top(a);i--)n++;return n;}
function shuffled(values,random){const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

// Remove repeated states from the witness, so a hint never sends the player
// around a generated loop. This is a valid route, not a claim of optimality.
function simplify(board,solution){
  const cursor=clone(board),path=[],seen=new Map([[key(cursor),0]]),states=[key(cursor)];
  for(const move of solution){
    if(!pour(cursor,...move))throw new Error('Invalid generated solution.');
    const current=key(cursor);
    if(seen.has(current)){
      const length=seen.get(current);for(const state of states.splice(length+1))seen.delete(state);path.length=length;
    }else{path.push(move);states.push(current);seen.set(current,path.length);}
  }
  return path;
}
function candidate(level,config,attempt){
  const random=rng(91379+level*15331+attempt*7193),n=config.colors,buffer=n;
  const board=Array.from({length:n},(_,c)=>[c,c,c,c]).concat([[],[]]),dense=config.targetComplexity>2*n-1;let solution=[];
  while(boardComplexity(board)<config.targetComplexity){
    const remaining=config.targetComplexity-boardComplexity(board),eligible=Array.from({length:n},(_,i)=>i).filter(i=>topRun(board[i])>1),options=[],seen=new Set();
    const add=cycle=>{
      if(cycle.some((i,j)=>top(board[i])===top(board[cycle[(j+1)%cycle.length]])))return;
      const identity=cycle.join(',');if(seen.has(identity))return;seen.add(identity);
      const runs=cycle.map(i=>topRun(board[i])),sameBand=runs.every(run=>run===runs[0]);
      // Deep mixtures need to exchange equally sized top bands. Combining a
      // thick band with a thin one prematurely freezes the thick band too.
      if(dense&&!sameBand)return;
      const max=Math.min(...runs)-1;if(max<1)return;
      const fresh=cycle.filter(i=>uniform(board[i])).length;
      const groupSize=eligible.filter(i=>topRun(board[i])===runs[0]).length;
      const orphan=dense&&sameBand&&groupSize-cycle.length===1&&remaining>cycle.length;
      options.push({cycle,max,weight:fresh/cycle.length*70+(cycle.length===config.preferredCycle?20:0)-(remaining-cycle.length===1?120:0)-(orphan?100:0)+random()*12});
    };
    for(let length=2;length<=Math.min(4,eligible.length,remaining);length++){
      // A one-layer remainder is penalized, while shorter cycles remain an
      // available fallback when the top bands cannot support a longer ring.
      if(length===2){for(let i=0;i<eligible.length;i++)for(let j=i+1;j<eligible.length;j++)add([eligible[i],eligible[j]]);}
      else for(let sample=0;sample<48;sample++)add(shuffled(eligible,random).slice(0,length));
    }
    if(!options.length)break;
    options.sort((a,b)=>b.weight-a.weight);const {cycle,max}=options[0];
    const k=dense?max:Math.max(1,max-Number(random()<.35));
    board[buffer].push(...board[cycle[0]].splice(-k));
    for(let i=0;i<cycle.length-1;i++)board[cycle[i]].push(...board[cycle[i+1]].splice(-k));
    board[cycle.at(-1)].push(...board[buffer].splice(-k));
    const inverse=[[cycle.at(-1),buffer]];
    for(let i=cycle.length-2;i>=0;i--)inverse.push([cycle[i],cycle[i+1]]);
    inverse.push([buffer,cycle[0]]);solution=[...inverse,...solution];
  }
  const complexity=boardComplexity(board),mixed=board.filter(a=>a.length&&!uniform(a)).length;
  // Connected colour dependencies favour puzzles that involve the collection
  // rather than several unrelated swaps. Seed noise only breaks equal ratings.
  const edges=new Set();for(const a of board)for(let i=1;i<a.length;i++)if(a[i]!==a[i-1])edges.add([a[i],a[i-1]].sort().join(':'));
  const rating=mixed*1000-Math.abs(config.targetComplexity-complexity)*100+edges.size+random();
  return {board,solution,complexity,rating};
}
export function puzzleCandidates(level,config,{offset=0,count=32}={}){
  const candidates=[];
  for(let attempt=offset;attempt<offset+count;attempt++){
    const result=candidate(level,config,attempt);
    if(result.board.some(a=>a.length&&uniform(a))||result.complexity<config.minComplexity||result.complexity>config.maxComplexity)continue;
    candidates.push({...result,solution:simplify(result.board,result.solution),config});
  }
  return candidates;
}
export function buildPuzzle(level,config){
  let best;for(let attempt=0;attempt<32;attempt++){const current=candidate(level,config,attempt);if(!best||current.rating>best.rating)best=current;}
  if(best.board.some(a=>a.length&&uniform(a)))throw new Error(`Level ${level} did not mix every essence.`);
  best.solution=simplify(best.board,best.solution);
  return {...best,config};
}
