import {portraitUrl} from '../artwork/portraits.js';
import {template} from './template.js';
import {bottle} from '../artwork/glass.js';
import {colors} from '../artwork/palette.js';
import {plantMarkup} from '../artwork/plants.js';
import {uniform,top,moveAmount} from '../engine.js';
import {installDrag} from '../input/drag.js';
import {createAudio} from '../animations/audio.js';
import {createEffects} from '../animations/effects.js';
import {createNavigation} from './navigation.js';
import {MAX_LEVEL} from '../core/progress.js';
import {installBoardLayout} from './layout.js';
import {createBackupPanel} from './backup.js';

const icons={undo:'<path d="M8 4 3 9l5 5M3 9h10a6 6 0 0 1 0 12"/>',restart:'<path d="M3 10a9 9 0 1 1 2 9M3 3v7h7"/>',hint:'<path d="M9 18h6m-6 3h6M8 14a7 7 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3Z"/>',settings:'<path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h4l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3Z"/><circle cx="11" cy="12" r="3"/>',sound:'<path d="M11 4 5 9H2v6h3l6 5ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',muted:'<path d="M11 4 5 9H2v6h3l6 5ZM16 9l6 6m0-6-6 6"/>'};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

export function createView(root,session,{chrome='full',initialScreen=chrome==='compact'?'play':'home',backupFiles}={}){
  const doc=root.ownerDocument,abort=new AbortController(),listeners={signal:abort.signal};
  root.innerHTML=template;
  const $=selector=>root.querySelector(selector);
  const shell=$('.game-shell');shell.dataset.chrome=chrome;
  const styles=['styles.css','animations.css','greenhouse.css','play.css','backup.css'].map(name=>{
    const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL(name,import.meta.url).href;
    const loaded=new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=()=>reject(new Error(`Could not load ${name}.`));abort.signal.addEventListener('abort',resolve,{once:true});});
    root.insertBefore(link,shell);return loaded;
  });
  const audio=createAudio(),effects=createEffects(root);
  const layout=installBoardLayout(root);
  let selected=null,busy=false,disposed=false,revision=0,winTimer;
  let pendingEssences=[],freshBloom=-1,pendingWin=false,freshHabitat='';
  let previousColors=session.getState().difficulty.colors;
  const unsub=[];
  const on=(type,fn)=>unsub.push(session.on(type,event=>fn(event.detail.data)));
  const listen=(node,event,fn)=>node.addEventListener(event,fn,listeners);
  const state=()=>session.getState();
  const message=(text,error=false)=>{$('#message').textContent=text;$('#message').classList.toggle('error',error);};
  const tone=type=>audio.playSound(type,state().preferences.sound);
  function renderBoard(s){
    const board=$('#board');
    s.board.forEach((layers,i)=>{
      const extra=s.extraPipetteUsed&&i===s.board.length-1,key=`${layers.join(',')}|${s.preferences.patterns}|${extra}`;
      let node=board.querySelector(`[data-vial="${i}"]`);
      if(node?.dataset.artKey!==key){
        const fragment=doc.createElement('template');fragment.innerHTML=bottle(layers,i,selected,s.preferences.patterns,extra);
        const next=fragment.content.firstElementChild;next.dataset.artKey=key;
        if(node)node.replaceWith(next);else board.append(next);node=next;
      }
      node.classList.toggle('selected',selected===i);node.setAttribute('aria-pressed',String(selected===i));node.classList.remove('target','drop-valid','drop-invalid');
    });
    while(board.children.length>s.board.length)board.lastElementChild.remove();
  }
  function render(){
    if(disposed)return;const s=state(),focus=root.activeElement?.dataset?.vial;
    renderBoard(s);
    $('#board').dataset.layout=s.board.length<=6?'small':s.board.length>12?'expanded':'standard';
    layout.update();
    $('#level').textContent=String(s.level).padStart(2,'0');$('#moves').textContent=s.moves;
    $('#completed').textContent=`${s.board.filter(a=>a.length===4&&uniform(a)).length} / ${s.difficulty.colors}`;
    $('#hint-count').textContent=s.hintsRemaining;
    $('#undo').disabled=!s.history.length||busy||s.paused;
    $('#hint').disabled=!s.hintsRemaining||busy||s.paused||s.complete;
    $('#restart').disabled=busy||s.paused;
    $('#extra-pipette').disabled=busy||!s.extraPipetteAvailable;
    $('#extra-pipette-label').textContent=s.extraPipetteUsed?'Extra Pipette Added':'Extra Pipette';
    $('#extra-pipette-note').textContent=s.extraPipetteUsed?'Yours for this level':'Free · once per level';
    $('#extra-pipette').classList.toggle('assistance-added',s.extraPipetteUsed);
    $('#level-name').textContent=s.difficulty.pacing??(s.difficulty.stage?`Stage ${s.difficulty.stage}`:'Classic');
    $('#level-name').title=$('#level-name').textContent;
    $('#difficulty-readout').textContent=`${s.difficulty.recipeLabel??s.difficulty.title} · ${s.difficulty.colors} essences · ${s.board.length} vials`;
    $('.chapter').textContent=`✦ THE GREENHOUSE / STAGE ${s.difficulty.stage||'CLASSIC'}`;
    $('#sound').innerHTML=icon(s.preferences.sound?'sound':'muted');
    $('#sound').setAttribute('aria-label',s.preferences.sound?'Mute sound':'Enable sound');$('#sound').title=s.preferences.sound?'Mute sound':'Enable sound';
    shell.toggleAttribute('data-paused',s.paused);
    const unlocked=Math.max(s.difficulty.colors,...s.garden.map((n,i)=>n?i+1:0));
    $('#garden-plants').style.setProperty('--garden-columns',Math.min(unlocked,5));
    $('#garden-plants').innerHTML=colors.slice(0,unlocked).map((c,i)=>plantMarkup(i,s.garden[i],i===freshBloom)).join('');
    $('#essences').innerHTML=colors.slice(0,s.difficulty.colors).map(c=>`<span class="essence"><i style="--c:${c.hex}"></i>${c.name}</span>`).join('');
    $('#garden-total').textContent=s.rewards.length?`${s.rewards.length} ${s.rewards.length===1?'BLOOM':'BLOOMS'} EARNED`:'COMPLETE AN ESSENCE TO GROW A FLOWER';
    $('#score-readout').textContent=`${s.score.current} points · ${s.score.total} total`;
    if(focus!==undefined)$(`[data-vial="${focus}"]`)?.focus({preventScroll:true});
    freshBloom=-1;
  }
  function show(content){if(disposed)return;$('#modal-content').innerHTML=content;if(!$('#modal').open)$('#modal').showModal();}
  function close(){$('#modal').close();}
  const navigation=createNavigation(root,session,{initialScreen,onPortrait(essence){show(`<div class="eyebrow">YOUR BOTANICAL COLLECTION</div><h2>${colors[essence].name}</h2><img class="portrait-detail" src="${portraitUrl(essence)}" alt="Illustrated botanical portrait of ${colors[essence].name}"><p>Earned with five blooms. Yours to keep.</p>`);},beforeNavigate(){
    revision++;drag.cancel();effects.cancel();audio.cancel();busy=false;selected=null;clearTimeout(winTimer);close();render();
  },requestLevel(level,{refresh=false}={}){
    if(state().paused)return false;
    if(level===state().level&&!refresh)return true;
    if(!state().moves||state().complete)return session.startLevel(level);
    show(`<div class="eyebrow">A DIFFERENT DISCOVERY</div><h2>Explore level ${level}?</h2><p>This replaces your current arrangement. Your earned blooms and completed levels stay in your journal.</p><button class="game-button" id="confirm-level">Explore this level →</button><button class="game-button" id="keep-puzzle">Keep my current puzzle</button>`);
    return new Promise(resolve=>{
      const modal=$('#modal');let settled=false;
      const finish=value=>{if(settled)return;settled=true;modal.removeEventListener('close',cancel);abort.signal.removeEventListener('abort',cancel);resolve(value);};
      const cancel=()=>finish(false);
      modal.addEventListener('close',cancel,{once:true});abort.signal.addEventListener('abort',cancel,{once:true});
      listen($('#confirm-level'),'click',()=>{finish(session.startLevel(level));close();});
      listen($('#keep-puzzle'),'click',close);
    });
  }});
  function win(){
    // Native pickers can resume a completed puzzle while the backup dialog stays open.
    message('Perfect harmony. Every essence has found its home.');
    if(backupPanel.isActive())return;
    const token=revision;clearTimeout(winTimer);
    winTimer=setTimeout(()=>{
      if(disposed||backupPanel.isActive()||navigation.getScreen()!=='play'||revision!==token||!state().complete||state().paused)return;const s=state();
      tone('win');effects.celebrate(colors.slice(0,s.difficulty.colors));
      show(`<div class="win-symbol">❧</div><div class="eyebrow" style="justify-content:center">LEVEL ${String(s.level).padStart(2,'0')} COMPLETE</div><h2 class="win-title">Beautifully in balance.</h2><p class="win-title">Every drop, right where it belongs.<br>Your garden is blooming with the essences you restored.</p><div class="win-stats">${s.moves} MOVES · ${s.score.current} POINTS</div>${s.level<MAX_LEVEL?`<button class="game-button" id="next-level">Explore level ${s.level+1} <span>→</span></button>`:''}<button class="game-button" id="visit-garden">Visit your living garden ❧</button>`);
      if($('#next-level'))listen($('#next-level'),'click',()=>{close();session.nextLevel();});
      listen($('#visit-garden'),'click',()=>navigation.navigate('garden'));
    },1050);
  }
  async function performMove(from,to,offset){
    if(disposed||navigation.getScreen()!=='play'||busy||state().paused||$('#modal').open)return;
    if(!session.canMove(from,to)){selected=null;render();message('Choose a vial with room and a matching top essence.',true);return;}
    busy=true;render();selected=null;const token=revision;
    message('A little alchemy, one drop at a time.');
    audio.unlockAudio(state().preferences.sound);
    try{
      const before=state(),transfer={fromLayers:before.board[from],toLayers:before.board[to],essence:top(before.board[from]),amount:moveAmount(before.board,from,to),patterns:before.preferences.patterns};
      const finished=await effects.animatePour($(`[data-vial="${from}"]`),$(`[data-vial="${to}"]`),transfer,offset,{onFlowStart:timing=>audio.startPour(state().preferences.sound,timing),onSettle:()=>tone('place')});
      if(disposed||token!==revision)return;
      if(!finished){message('Pour paused. Your essences are safe. Try again when ready.');return;}
      busy=false;session.move(from,to);
    }catch(error){if(!disposed){session.emit('view-error',{message:error.message});message('The pour was cancelled. Please try again.',true);}}
    finally{if(!disposed&&busy){busy=false;render();}}
  }
  function keyboardChoose(i){
    const s=state();if(busy||s.paused||s.complete)return;
    if(selected===null){if(!s.board[i].length||(s.board[i].length===4&&uniform(s.board[i])))return;selected=i;render();message('Choose a matching vial and press Enter to pour.');}
    else if(selected===i){selected=null;render();message('Drag a vial onto another to pour.');}
    else performMove(selected,i);
  }
  $('#board').setAttribute('aria-label','Potion vials');
  const drag=installDrag({root,container:$('#board'),canStart:i=>navigation.getScreen()==='play'&&!disposed&&!busy&&!state().paused&&!state().complete&&!$('#modal').open&&!!state().board[i].length&&!(state().board[i].length===4&&uniform(state().board[i])),canPour:(from,to)=>session.canMove(from,to),onDrop:performMove,onCancel:()=>{selected=null;render();},onMessage:message,onLift:()=>{audio.unlockAudio(state().preferences.sound);tone('pickup');}});
  root.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));$('#settings').innerHTML=icon('settings');
  $('#essences').innerHTML=colors.map(c=>`<span class="essence"><i style="--c:${c.hex}"></i>${c.name}</span>`).join('');
  const score=doc.createElement('div');score.id='score-readout';score.className='score-readout';$('.controls').after(score);
  const difficulty=doc.createElement('div');difficulty.id='difficulty-readout';difficulty.className='difficulty-readout';$('.game-meta').after(difficulty);
  const assistance=doc.createElement('div');assistance.className='assistance-controls';
  assistance.innerHTML='<button class="game-button extra-pipette-button" id="extra-pipette" type="button" aria-describedby="extra-pipette-description"><span class="extra-pipette-icon" aria-hidden="true"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4h8m-6 0v5c0 3-5 4-5 8 0 3 4 8 7 8s7-5 7-8c0-4-5-5-5-8V4M10 17h8M22 4v6m-3-3h6"/></svg></span><span class="assistance-copy"><span id="extra-pipette-label">Extra Pipette</span><small id="extra-pipette-note">Free · once per level</small></span><span class="assistance-leaf" aria-hidden="true">❧</span></button><p id="extra-pipette-description">A little room to grow. Keeps your score and progress.</p>';
  score.after(assistance);
  listen($('#extra-pipette'),'click',()=>{if(!busy)session.addExtraPipette();});
  listen($('#board'),'click',e=>{const el=e.target.closest('[data-vial]');if(el&&e.detail===0)keyboardChoose(Number(el.dataset.vial));});
  listen($('#undo'),'click',()=>{if(!busy)session.undo();});
  listen($('#close-modal'),'click',close);
  listen($('#modal'),'click',e=>{if(e.target===$('#modal')){const r=$('#modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
  function help(){
    show('<div class="eyebrow">THE ALCHEMIST’S NOTES</div><h2>A little order.<br>A little wonder.</h2><p>Hold a vial, drag it onto an empty vial or matching top essence, then release to pour. Four matching drops complete an essence: its stopper closes and a flower blooms.</p><p>Need a little space? Extra Pipette adds one free empty vessel per level. It stays through undo, restart, and saved progress. Hints and the extra pipette keep your score unchanged.</p><p>Use Tab and Enter to play with a keyboard. Undo with Z. Earn up to 1,000 points per level, minus 10 per move. Garden blooms are awarded once per essence per level.</p><button class="game-button" id="got-it">Enter the greenhouse →</button>');
    listen($('#got-it'),'click',close);
  }
  listen($('#help'),'click',help);listen($('#about'),'click',help);
  listen($('.wordmark'),'click',e=>{e.preventDefault();navigation.navigate('home');});
  listen($('#restart'),'click',()=>{
    if(!state().moves){session.restart();return;}
    show('<div class="eyebrow">A FRESH START</div><h2>Begin again?</h2><p>Reset the arrangement and restore your hints. Your extra pipette and earned garden blooms are kept.</p><button class="game-button" id="confirm-restart">Restart this level ↻</button>');
    listen($('#confirm-restart'),'click',()=>{close();session.restart();});
  });
  listen($('#hint'),'click',()=>{if(busy)return;const hint=session.hint();if(hint){selected=hint.from;render();$(`[data-vial="${hint.to}"]`).classList.add('target');message(`Drag vial ${hint.from+1} onto vial ${hint.to+1}. Follow the golden glow.`);}else message('No hint found. Try undoing a few moves.',true);});
  listen($('#sound'),'click',()=>{session.setPreferences({sound:!state().preferences.sound});audio.unlockAudio(state().preferences.sound);tone('clink');});
  const backupPanel=createBackupPanel(root,session,{show,files:backupFiles,prepare(){revision++;drag.cancel();effects.cancel();audio.cancel();clearTimeout(winTimer);selected=null;busy=false;render();}});
  listen($('#settings'),'click',()=>{
    const s=state();show(`<div class="eyebrow">MAKE YOURSELF AT HOME</div><h2>Your greenhouse</h2><label class="setting-row">Gentle sound effects <input id="sound-setting" type="checkbox" ${s.preferences.sound?'checked':''}></label><label class="setting-row">Symbols on essences <input id="pattern-setting" type="checkbox" ${s.preferences.patterns?'checked':''}></label><p>Symbols distinguish essences by shape as well as color.</p><button class="game-button" id="open-backups">Backup & restore progress</button><p class="backup-settings-note">Keep a copy of your garden, or move it to another device.</p>`);
    listen($('#sound-setting'),'change',e=>{session.setPreferences({sound:e.target.checked});audio.unlockAudio(e.target.checked);tone('clink');});
    listen($('#pattern-setting'),'change',e=>session.setPreferences({patterns:e.target.checked}));
    listen($('#open-backups'),'click',()=>backupPanel.open());
  });
  listen(root,'keydown',e=>{
    if(navigation.getScreen()!=='play'||$('#modal').open||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key.toLowerCase()==='z'){e.preventDefault();if(!busy)session.undo();}
    if(e.key==='Escape'){drag.cancel();selected=null;render();}
  });
  on('essence-completed',data=>pendingEssences.push(data));
  on('reward-earned',data=>{freshBloom=data.essence;});
  on('garden-progress',data=>{if(data.newHabitats.length)freshHabitat=data.habitat.name;});
  on('screen-changed',({screen})=>{if(screen==='play'&&state().complete&&!state().paused)win();});
  on('level-completed',()=>{pendingWin=true;});
  on('state-changed',({reason})=>{
    const grew=state().difficulty.colors>previousColors;previousColors=state().difficulty.colors;
    revision++;
    if(busy){effects.cancel();busy=false;}
    if(reason!=='move'){drag.cancel();selected=null;clearTimeout(winTimer);}
    if(['level','import','pause'].includes(reason)){close();effects.cancel();audio.cancel();pendingWin=false;}
    if(reason==='preferences'&&!state().preferences.sound)audio.cancel();
    render();navigation.render();
    const completed=pendingEssences;pendingEssences=[];
    completed.forEach(({vial})=>effects.completeVial($(`[data-vial="${vial}"]`),{onSeal:()=>tone('seal'),onBloom:()=>tone('bloom')}));
    if(pendingWin||(state().complete&&!state().paused&&['move','import','preferences','resume'].includes(reason))){pendingWin=false;win();}
    else if(state().paused)message('The greenhouse is resting.');
    else message(freshHabitat?`${freshHabitat} has opened. Visit your garden to explore.`:reason==='extra-pipette'?'An extra pipette, a little breathing room. Your score stays the same.':reason==='level'&&grew?`Your collection grows: ${state().difficulty.colors} essences and ${state().board.length} vials.`:reason==='undo'?'One step back. Your garden blooms are safe.':completed.length?'An essence restored. Your garden is growing.':'Drag a vial onto another to pour.');
    freshHabitat='';
  });
  render();message(state().complete?'This level is complete. Your garden is ready for a new discovery.':'Drag a vial onto another to pour.');
  return {
    showScreen:screen=>navigation.navigate(screen),getScreen:()=>navigation.getScreen(),
    ready:Promise.all(styles).then(()=>{if(!disposed&&state().complete)win();}),
    destroy(){if(disposed)return;disposed=true;revision++;clearTimeout(winTimer);abort.abort();unsub.forEach(fn=>fn());backupPanel.destroy();layout.destroy();navigation.destroy();drag.destroy();effects.destroy();audio.destroy();$('#modal')?.close();root.replaceChildren();},
  };
}
