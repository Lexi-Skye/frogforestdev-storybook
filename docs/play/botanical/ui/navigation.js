import {portraitUrl} from '../artwork/portraits.js';
import {gardenProgress,habitats,growthName,portraitProgress,PORTRAIT_BLOOMS} from '../core/garden.js';
import {plantMarkup} from '../artwork/plants.js';
import {colors} from '../artwork/palette.js';
import {getLevelConfig} from '../engine.js';
import {MAX_LEVEL} from '../core/progress.js';

const PAGE_SIZE=24;
const stages=[1,5,10,20,35,55,80,110];
export function createNavigation(root,session,{initialScreen='home',beforeNavigate=()=>{},requestLevel,onPortrait=()=>{}}={}){
  if(!['home','play','levels','garden'].includes(initialScreen))throw new TypeError('Invalid initialScreen.');
  const doc=root.ownerDocument,shell=root.querySelector('.game-shell'),main=root.querySelector('main');
  const panel=doc.createElement('section');panel.className='journal-panel';panel.tabIndex=-1;panel.setAttribute('aria-label','Greenhouse journal');main.before(panel);
  const nav=doc.createElement('nav');nav.className='greenhouse-nav';nav.setAttribute('aria-label','Greenhouse');
  nav.innerHTML='<button data-screen="home">⌂ <span>Home</span></button><button data-screen="levels">▦ <span>Levels</span></button><button data-screen="garden">❧ <span>Garden</span></button><button data-screen="play">♧ <span>Play</span></button>';
  root.querySelector('header').after(nav);
  const abort=new AbortController();let destroyed=false,screen=initialScreen,page=Math.floor((session.getState().level-1)/PAGE_SIZE);
  const button=(target,label,classes='')=>`<button class="game-button ${classes}" data-screen="${target}">${label}</button>`;
  function render(){
    const s=session.getState(),g=gardenProgress(s.rewards);
    shell.dataset.screen=screen;shell.dataset.habitat=g.habitat.id;
    main.hidden=screen!=='play';panel.hidden=screen==='play';
    nav.querySelectorAll('[data-screen]').forEach(b=>{b.setAttribute('aria-current',b.dataset.screen===screen?'page':'false');});
    if(screen==='play')return;
    if(screen==='home'){
      panel.innerHTML=`<div class="home-layout"><div class="home-copy"><div class="journal-kicker">A LITTLE ORDER. A LITTLE WONDER.</div><h1>The Botanical<br><em>Alchemist</em></h1><p class="home-intro">Gather your thoughts.<br>Let your garden grow.</p><p class="home-description">Restore a little harmony to the greenhouse, one colourful drop at a time.</p>${button('play',`${s.complete?'Return to':'Continue'} level ${s.level} <span>→</span>`,'primary-action')}<div class="home-secondary">${button('levels','Explore levels')}${button('garden','Visit your garden')}</div><div class="saved-note">${s.moves?`${s.moves} moves · your arrangement is saved`:'Take your time. Everything grows at its own pace.'}</div></div><div class="home-vignette" aria-label="Your growing greenhouse"><div class="vignette-arch"><div class="vignette-sun">✧</div><div class="vignette-caption">${g.habitat.name}</div><div class="vignette-plants">${[0,2,1].map(i=>plantMarkup(i,g.counts[i])).join('')}</div><div class="vignette-shelf"></div><span class="vignette-label">BOTANICAL COLLECTION · Nº ${String(s.level).padStart(3,'0')}</span></div><div class="garden-invitation"><span>❧</span><div><b>${g.blooms?`${g.blooms} blooms, and counting`:'Something lovely starts here'}</b><p>${g.next?`${g.remaining} more ${g.remaining===1?"bloom":"blooms"} open ${g.next.name.toLowerCase()}.`:'Every bloom makes this sanctuary a little more yours.'}</p></div></div></div></div><div class="home-stats"><div><strong>${s.completedLevels.length}</strong><span>LEVELS RESTORED</span></div><div><strong>${g.species} / 10</strong><span>PLANTS DISCOVERED</span></div><div><strong>${g.blooms}</strong><span>BLOOMS GROWN</span></div></div>`;
    }else if(screen==='levels'){
      const start=page*PAGE_SIZE+1,end=Math.min(MAX_LEVEL,start+PAGE_SIZE-1),done=new Set(s.completedLevels);
      panel.innerHTML=`<div class="journal-kicker">THE ALCHEMIST’S JOURNAL</div><h1>A path through <em>the glass.</em></h1><p class="panel-intro">A little challenge. A little breathing room.<br>Every level is open. Explore at your own pace.</p>${s.ruleset!=='progressive-v4'?`<div class="revision-note"><p>Your saved arrangement is kept. A revised version of this puzzle is available.</p><button class="game-button" data-refresh="${s.level}">Try revised level ${s.level}</button></div>`:''}<div class="stage-tabs" aria-label="Difficulty stages">${stages.map((n,i)=>`<button data-stage="${n}" title="${getLevelConfig(n).title}">${i+3} essences</button>`).join('')}</div><div class="level-grid">${Array.from({length:end-start+1},(_,i)=>{const level=start+i,c=getLevelConfig(level);if(level===s.level&&s.ruleset!=='progressive-v4'){c.pacing='Saved puzzle';c.recipeLabel='Original arrangement';}return `<button class="level-tile ${done.has(level)?'restored':''} ${level===s.level?'current':''}" data-level="${level}" title="${c.recipeLabel} · ${c.pacing}" aria-label="Level ${level}, ${c.colors} essences${done.has(level)?', complete':''}${level===s.level?', current puzzle':''}"><span class="level-seal">${done.has(level)?'❧':'✧'}</span><strong>${level}</strong><small>${level===s.level?'CURRENT':done.has(level)?'RESTORED':`${c.colors} ESSENCES`}</small><span class="level-mood">${c.pacing}</span></button>`;}).join('')}</div><div class="journal-pagination"><button data-page="${page-1}" ${page===0?'disabled':''}>← Previous</button><span>${start}–${end}</span><button data-page="${page+1}" ${end===MAX_LEVEL?'disabled':''}>Next →</button></div><form class="level-jump"><label for="level-number">Go to a level</label><input id="level-number" type="number" inputmode="numeric" min="1" max="${MAX_LEVEL}" value="${s.level}" required><button type="submit">Explore →</button></form><p class="journal-footnote">Completed levels carry a leaf seal. Returning to the current level keeps your puzzle intact.</p>`;
    }else{
      panel.innerHTML=`<div class="journal-kicker">EVERY ESSENCE LEAVES SOMETHING BEAUTIFUL</div><h1>Your living <em>garden.</em></h1><p class="panel-intro">${g.habitat.description}<br>Your blooms stay with you through restarts and replays.</p><div class="garden-progress-card"><span class="habitat-symbol">${g.habitat.symbol}</span><div><h2>${g.habitat.name}</h2><p>${g.next?`${g.remaining} ${g.remaining===1?"bloom":"blooms"} until ${g.next.name}`:'Your sun pavilion is in full bloom.'}</p><div class="growth-track" role="progressbar" aria-label="Garden scenery growth" aria-valuemin="0" aria-valuemax="${g.next?.threshold??60}" aria-valuenow="${Math.min(g.blooms,g.next?.threshold??60)}"><span style="width:${100*g.fraction}%"></span></div><small>${g.blooms} blooms · ${g.species} plants discovered</small></div></div><div class="habitat-trail">${habitats.map(h=>`<div class="habitat ${g.unlocked.includes(h.id)?'unlocked':''}"><span>${h.symbol}</span><b>${h.name}</b><small>${h.threshold===0?'Yours from the start':`${h.threshold} blooms`}</small></div>`).join('')}</div><div class="collection-grid">${colors.map((c,i)=>`<article class="plant-card ${g.counts[i]?'discovered':''}"><div class="specimen-number">SPECIMEN ${String(i+1).padStart(2,'0')}</div>${g.counts[i]>=5?`<button class="portrait-button" data-portrait="${i}" aria-label="View ${c.name} botanical portrait"><img class="flower-portrait" src="${portraitUrl(i)}" alt="Illustrated botanical portrait of ${c.name}" loading="lazy" width="1122" height="1402"></button>`:`<div class="portrait-growing">${plantMarkup(i,g.counts[i])}<span>Portrait growing</span></div>`}<h2>${c.name}</h2><span class="growth-label">${g.counts[i]>=5?'Portrait earned':`${g.counts[i]} / 5 blooms`}</span><p>${g.counts[i]>=5?`${g.counts[i]} blooms · ${growthName(g.counts[i])}`:`${portraitProgress(g.counts[i]).remaining} more blooms to reveal this portrait`}</p><div class="plant-growth-dots" aria-label="Growth milestones at 1, 3, 8 and 20 blooms">${[1,3,8,20].map(n=>`<i class="${g.counts[i]>=n?'grown':''}"></i>`).join('')}</div></article>`).join('')}</div><p class="journal-footnote">Each new essence restored earns one permanent bloom per level. Earn 5 blooms of the same essence across different levels to reveal its botanical portrait. Your existing blooms count.</p>${button('play','Back to the greenhouse →','garden-return')}`;
    }
  }
  function navigate(next,{focus=true,emit=true}={}){
    if(!['home','play','levels','garden'].includes(next))throw new TypeError('Invalid screen.');
    beforeNavigate();screen=next;if(next==='levels')page=Math.floor((session.getState().level-1)/PAGE_SIZE);render();
    if(focus){const target=next==='play'?root.querySelector('#board'):panel;if(next==='play')target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
    if(emit)session.emit('screen-changed',{screen:next});
  }
  async function chooseLevel(level,refresh=false){
    if(!Number.isSafeInteger(level)||level<1||level>MAX_LEVEL)return;
    if(await requestLevel(level,{refresh})){if(!destroyed)navigate('play');}
  }
  function handleClick(e){
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.portrait!==undefined)onPortrait(Number(b.dataset.portrait));
    else if(b.dataset.screen)navigate(b.dataset.screen);
    else if(b.dataset.refresh)chooseLevel(Number(b.dataset.refresh),true);
    else if(b.dataset.level)chooseLevel(Number(b.dataset.level));
    else if(b.dataset.page!==undefined){page=Number(b.dataset.page);render();panel.focus({preventScroll:true});}
    else if(b.dataset.stage){page=Math.floor((Number(b.dataset.stage)-1)/PAGE_SIZE);render();}
  }
  nav.addEventListener('click',handleClick,{signal:abort.signal});panel.addEventListener('click',handleClick,{signal:abort.signal});
  panel.addEventListener('submit',e=>{if(e.target.matches('.level-jump')){e.preventDefault();chooseLevel(Number(panel.querySelector('#level-number').value));}},{signal:abort.signal});
  render();
  return {navigate,render,getScreen:()=>screen,destroy(){destroyed=true;abort.abort();nav.remove();panel.remove();}};
}
