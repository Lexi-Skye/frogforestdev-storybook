export const CAPACITY=4;
export const top=a=>a[a.length-1];
export const uniform=a=>a.length>0&&a.every(c=>c===a[0]);
export const solved=board=>board.every(a=>!a.length||(a.length===CAPACITY&&uniform(a)));
export const clone=board=>board.map(a=>[...a]);
export function moveAmount(board,from,to){
  if(from===to||!board[from]?.length||!board[to]||board[to].length>=CAPACITY)return 0;
  const a=board[from],b=board[to],color=top(a);if(b.length&&top(b)!==color)return 0;
  let run=0;for(let i=a.length-1;i>=0&&a[i]===color;i--)run++;
  return Math.min(run,CAPACITY-b.length);
}
export function pour(board,from,to){const n=moveAmount(board,from,to);if(!n)return false;board[to].push(...board[from].splice(-n));return true;}
export function boardComplexity(board){return board.reduce((sum,a)=>sum+a.filter((c,i)=>i===0||a[i-1]!==c).length,0)-new Set(board.flat()).size;}
