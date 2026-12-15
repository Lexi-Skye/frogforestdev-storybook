// Choose a readable grid from the actual play area, including the extra vessel.
export function fitBoard(width,height,count){
  if(width<=0||height<=0||count<1)return null;
  const columnGap=width<500?8:18,rowGap=16;
  let best;
  for(let columns=1;columns<=count;columns++){
    const rows=Math.ceil(count/columns),cellWidth=Math.min(100,(width-columnGap*(columns-1))/columns);
    if(cellWidth<44)continue;
    const vialHeight=Math.min(210,(height-rowGap*(rows-1))/rows,cellWidth*2.3);
    const score=vialHeight-(columns*rows-count)*.8;
    if(!best||score>best.score)best={columns,rows,width:cellWidth,height:vialHeight,columnGap,rowGap,score};
  }
  return best;
}
export function installBoardLayout(root){
  const shell=root.querySelector('.game-shell'),wrap=root.querySelector('.board-wrap'),board=root.querySelector('#board');
  if(shell.dataset.chrome!=='full')return {update(){},destroy(){}};
  let previous='';
  function update(){
    const box=wrap.getBoundingClientRect(),fit=fitBoard(box.width,box.height-12,board.children.length);
    if(!fit)return;
    const key=JSON.stringify(fit);if(previous===key)return;previous=key;
    for(const [property,value] of Object.entries({'--board-columns':fit.columns,'--board-rows':fit.rows,'--vial-width':`${fit.width}px`,'--vial-height':`${fit.height}px`,'--vial-column-gap':`${fit.columnGap}px`,'--vial-row-gap':`${fit.rowGap}px`}))board.style.setProperty(property,value);
  }
  const observer=new ResizeObserver(update);observer.observe(wrap);
  return {update,destroy(){observer.disconnect();}};
}
