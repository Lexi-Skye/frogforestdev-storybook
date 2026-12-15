// Keep content in reading order and measure the actual type, links and artwork
// against the fixed book. Only add leaves when an existing leaf needs them.
const splitContainers = 'ul,ol,.book-links,.app-actions,.about-copy';

function units(root) {
 const result=[];
 for (const node of root.children) {
  if (node.matches(splitContainers) && node.children.length>1) {
   const group=node.cloneNode(false);
   [...node.children].forEach((child,index)=>result.push({node:child,group,index}));
  } else result.push({node});
 }
 return result;
}
function write(root,items) {
 root.replaceChildren();
 let previous=null, parent=root;
 for (const unit of items) {
  if(unit.group!==previous || !unit.group) {
   parent=root;
   if(unit.group) {
    parent=unit.group.cloneNode(false);
    if(parent.tagName==='OL') {
     parent.start=Number(unit.group.getAttribute('start')??1)+unit.index;
     if(parent.classList.contains('book-contents'))parent.style.setProperty('--chapter-start',parent.start-1);
    }
    root.append(parent);
   }
  }
  parent.append(unit.node.cloneNode(true));
  previous=unit.group;
 }
}
export function paginate(authored,holder,render) {
 const target=document.createElement('div');
 target.className='pagination-probe';
 target.inert=true;target.setAttribute('aria-hidden','true');
 holder.append(target);
 const result=[];
 try {
  for (const source of authored) {
   const pg={...source,baseId:source.id,start:0};
   if(pg.kind==='game') {
    const draft=document.createElement('template');draft.innerHTML=pg.content;
    const mount=draft.content.querySelector('[data-real-game]');
    mount.remove();
    const boardId=pg.id+'-board';
    draft.innerHTML+='<p><button type="button" class="book-primary" data-go="'+boardId+'">Open the game <span aria-hidden="true">›</span></button></p>';
    result.push({...pg,kind:'page',content:draft.innerHTML});
    result.push({...pg,id:boardId,start:1,title:mount.dataset.realGame==='botanical'?'Sort the essences':'Memory Match',content:mount.outerHTML});
    continue;
   }
   const spread=render(pg);
   target.replaceChildren(spread);
   const leaf=spread.querySelector('.leaf-copy');
   const body=leaf.querySelector('.leaf-body');
   const tag=leaf.querySelector('.leaf-tag');
   const foot=parseFloat(getComputedStyle(leaf).paddingBottom);
   const shortfall=()=>body.getBoundingClientRect().bottom+foot-leaf.getBoundingClientRect().bottom;
   const fits=()=>shortfall()<=0.5&&leaf.scrollHeight<=leaf.clientHeight+1;
   if(fits()){result.push(pg);continue;}
   const semantic=units(body);
   if(!semantic.length){result.push(pg);continue;}
   let first=0,part=0;
   while(first<semantic.length) {
    tag.textContent=pg.tag+(part?' · Continued':'');
    let end=first;
    while(end<semantic.length) {
     // Don't leave a section heading alone at the turn.
     const take=/^H[2-6]$/.test(semantic[end].node.tagName)&&end+1<semantic.length?2:1;
     write(body,semantic.slice(first,end+take));
     if(!fits()&&end>first)break;
     end+=take;
     if(!fits())break;
    }
    write(body,semantic.slice(first,end));
    result.push({...pg,id:part?pg.id+'-leaf-'+first:pg.id,start:first,continuation:part>0,overset:fits()?0:Math.ceil(Math.max(shortfall(),leaf.scrollHeight-leaf.clientHeight))+2,content:body.innerHTML});
    part++;first=end;
   }
  }
 } finally {target.remove();}
 return result;
}
