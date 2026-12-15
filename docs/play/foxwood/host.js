let memoryEntry;
const available=['header','win','fox','mushroom','acorn','tree','leaf','squirrel'];
function make(tag,cls){const node=document.createElement(tag);node.className=cls;return node;}
const pieceSrc=name=>new URL('./pieces/'+name+'.png',import.meta.url).href;
function image(name,cls,alt=''){
 const im=make('img',cls);im.src=pieceSrc(name);im.alt=alt;
 return im;
}
export async function mountMemory(root){
 const games=new Map();
 window.Registry={add:entry=>games.set(entry.id,entry)};
 window.div=cls=>make('div',cls);
 window.btn=(name,fn)=>{const el=make('button','btn');el.type='button';el.textContent=name;el.onclick=fn;return el;};
 window.foxSrc=key=>pieceSrc(key==='memory_win'?'win':'header');
 window.foxImg=key=>image(key==='memory_win'?'win':'header','memory-fox');
 window.renderPiece=(el,key,emoji)=>{
  const label=key.replace('memory_','');
  const fallback=()=>{el.textContent=emoji;};
  el.setAttribute('aria-label',label);
  if(!available.includes(label)){fallback();return;}
  const im=image(label,'game-piece',label); im.addEventListener('error',fallback,{once:true});el.replaceChildren(im);
 };
 window.starString=count=>'★'.repeat(count);
 const entry=memoryEntry??=await import('./memory.js').then(()=>games.get('memory'));
 if(!entry)throw Error('Original Foxwood game did not register');
 entry.mount(root);
 const status=root.querySelector('.status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const grid=root.querySelector('.grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','Memory Match tiles');
 const labelTiles=()=>[...grid.children].forEach((tile,i)=>{if(!tile.textContent&&!tile.querySelector('img'))tile.setAttribute('aria-label','Face-down tile '+(i+1));});
 labelTiles();
 new MutationObserver(labelTiles).observe(grid,{subtree:true,childList:true});
}
