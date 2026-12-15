import {generate,generatePrevious,generateCampaignV3,generateLegacy,getLevelConfig,getPreviousConfig,getCampaignV3Config,classicConfig,MAX_ESSENCES,clone,moveAmount,pour,solved,uniform,solve,top} from '../engine.js';
import {GAME_ID,copy,freshProgress,validateProgress,validLevel,MAX_HISTORY,MAX_LEVEL} from './progress.js';
import {gardenProgress} from './garden.js';
import {createBackup,parseBackup} from './backup.js';

// Headless state and events. No DOM, audio, timers, network, or browser storage.
export class GameSession extends EventTarget {
  #progress; #paused=false; #destroyed=false; #sequence=0; #dispatchDepth=0; #destroyQueued=false;
  constructor({initialProgress,level=1,sound=true,patterns=false,instanceId}={}) {
    super();
    this.instanceId=instanceId??`alchemist-${globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2)}`;
    this.#progress=initialProgress===undefined?freshProgress(level,{sound,patterns}):validateProgress(initialProgress);
  }
  #assertAlive(){if(this.#destroyed)throw new Error('This game has been destroyed.');}
  #assertWritable(){this.#assertAlive();if(this.#dispatchDepth)throw new Error('Schedule game mutations after event delivery with queueMicrotask().');}
  emit(type,data={}) {
    const event={type,gameId:GAME_ID,instanceId:this.instanceId,version:1,sequence:++this.#sequence,timestamp:new Date().toISOString(),data:copy(data)};
    this.#dispatchDepth++;
    try{this.dispatchEvent(new CustomEvent('game-event',{detail:copy(event)}));this.dispatchEvent(new CustomEvent(type,{detail:copy(event)}));}
    finally{this.#dispatchDepth--;}
    return event;
  }
  on(type,listener){this.addEventListener(type,listener);return ()=>this.removeEventListener(type,listener);}
  getState(){
    this.#assertAlive();const p=this.#progress;
    const garden=Array(MAX_ESSENCES).fill(0);p.rewards.forEach(id=>garden[Number(id.split(':')[1])]++);
    const difficulty=p.ruleset==='classic-v1'?classicConfig():p.ruleset==='progressive-v2'?getPreviousConfig(p.level):p.ruleset==='progressive-v3'?getCampaignV3Config(p.level):getLevelConfig(p.level);
    return {...copy(p),difficulty,extraPipetteAvailable:!p.extraPipetteUsed&&!this.#paused&&!solved(p.board),moves:p.history.length,hintsUsed:3-p.hintsRemaining,paused:this.#paused,complete:solved(p.board),garden,
      score:{current:Math.max(0,1000-p.history.length*10),total:Object.values(p.bestScores).reduce((sum,n)=>sum+n,0),best:p.bestScores[p.level]??0}};
  }
  exportProgress(){this.#assertAlive();return copy(this.#progress);}
  exportBackup(){this.#assertAlive();return createBackup(this.#progress);}
  restoreBackup(text){this.#assertWritable();const backup=parseBackup(text);const state=this.importProgress(backup.progress);this.emit('backup-restored',{createdAt:backup.createdAt,summary:backup.summary});return state;}
  #changed(reason){this.emit('score-changed',{level:this.#progress.level,score:this.getState().score});this.emit('state-changed',{reason,state:this.getState()});this.emit('progress-changed',{reason,progress:this.exportProgress()});}
  importProgress(progress){this.#assertWritable();const next=validateProgress(progress);this.#progress=next;this.emit('progress-loaded',{progress:this.exportProgress()});this.#changed('import');return this.getState();}
  canMove(from,to){
    if(this.#destroyed||this.#paused||solved(this.#progress.board)||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=this.#progress.board.length||to>=this.#progress.board.length)return false;
    const a=this.#progress.board[from];return !(a.length===4&&uniform(a))&&!!moveAmount(this.#progress.board,from,to)&&this.#progress.history.length<MAX_HISTORY;
  }
  move(from,to){
    this.#assertWritable();if(!this.canMove(from,to))return false;
    const p=this.#progress,color=top(p.board[from]),amount=moveAmount(p.board,from,to);
    const wasComplete=p.board.map(a=>a.length===4&&uniform(a));
    p.history.push(clone(p.board));pour(p.board,from,to);
    const previousGarden=gardenProgress(p.rewards),rewards=[],essences=[];
    p.board.forEach((a,index)=>{
      if(a.length!==4||!uniform(a)||wasComplete[index])return;
      const essence=a[0],rewardId=`${p.level}:${essence}`;essences.push({level:p.level,vial:index,essence});
      if(!p.rewards.includes(rewardId)){p.rewards.push(rewardId);rewards.push({rewardId,type:'garden-bloom',level:p.level,essence,amount:1});}
    });
    const complete=solved(p.board),firstCompletion=complete&&!p.completedLevels.includes(p.level);
    if(complete){if(firstCompletion)p.completedLevels.push(p.level);p.bestScores[p.level]=Math.max(p.bestScores[p.level]??0,this.getState().score.current);}
    this.emit('move',{level:p.level,from,to,essence:color,amount,moves:p.history.length});
    essences.forEach(e=>this.emit('essence-completed',e));
    rewards.forEach(e=>this.emit('reward-earned',e));
    if(rewards.length){const garden=gardenProgress(p.rewards);const newPortraits=garden.portraits.filter(id=>!previousGarden.portraits.includes(id));this.emit('garden-progress',{...garden,newHabitats:garden.unlocked.filter(id=>!previousGarden.unlocked.includes(id)),newPortraits});newPortraits.forEach(essence=>this.emit('garden-portrait-unlocked',{essence,blooms:garden.counts[essence],threshold:5}));}
    if(firstCompletion)this.emit('level-completed',{completionId:`level:${p.level}`,level:p.level,moves:p.history.length,hintsUsed:3-p.hintsRemaining,score:this.getState().score,rewards:p.rewards.filter(id=>id.startsWith(`${p.level}:`))});
    this.#changed('move');return true;
  }
  undo(){this.#assertWritable();if(this.#paused||!this.#progress.history.length)return false;this.#progress.board=this.#progress.history.pop();this.emit('undo',{level:this.#progress.level,moves:this.#progress.history.length});this.#changed('undo');return true;}
  addExtraPipette(){
    this.#assertWritable();if(!this.getState().extraPipetteAvailable)return false;
    const p=this.#progress,vial=p.board.length;
    p.extraPipetteUsed=true;p.board.push([]);
    // Acquiring assistance is outside the move stack. Earlier undo snapshots
    // receive the same empty vessel so undo never removes the assistance.
    p.history.forEach(board=>board.push([]));
    this.emit('extra-pipette-added',{level:p.level,vial,vials:p.board.length,free:true});
    this.#changed('extra-pipette');return true;
  }
  hint(){
    this.#assertWritable();const p=this.#progress;if(this.#paused||!p.hintsRemaining||solved(p.board))return null;
    if(p.ruleset==='progressive-v2')generatePrevious(p.level);
    else if(p.ruleset==='progressive-v3')generateCampaignV3(p.level);
    else if(p.ruleset==='progressive-v4')generate(p.level);
    const path=solve(p.board);if(!path?.length)return null;p.hintsRemaining--;
    const [from,to]=path[0];this.emit('hint-used',{level:p.level,from,to,hintsRemaining:p.hintsRemaining});this.#changed('hint');return {from,to};
  }
  startLevel(level){this.#assertWritable();if(this.#paused)return false;validLevel(level);const p=this.#progress,keepExtra=p.level===level&&p.extraPipetteUsed;p.level=level;p.ruleset='progressive-v4';p.board=generate(level);p.extraPipetteUsed=keepExtra;if(keepExtra)p.board.push([]);p.history=[];p.hintsRemaining=3;this.emit('level-started',{level,difficulty:getLevelConfig(level)});this.#changed('level');return true;}
  restart(){this.#assertWritable();if(this.#paused)return false;if(this.#progress.ruleset!=='progressive-v4'){const p=this.#progress;p.board=p.ruleset==='classic-v1'?generateLegacy(p.level):p.ruleset==='progressive-v2'?generatePrevious(p.level):generateCampaignV3(p.level);if(p.extraPipetteUsed)p.board.push([]);p.history=[];p.hintsRemaining=3;this.emit('level-started',{level:p.level,difficulty:p.ruleset==='classic-v1'?classicConfig():p.ruleset==='progressive-v2'?getPreviousConfig(p.level):getCampaignV3Config(p.level)});this.#changed('level');return true;}return this.startLevel(this.#progress.level);}
  nextLevel(){this.#assertAlive();return solved(this.#progress.board)&&this.#progress.level<MAX_LEVEL?this.startLevel(this.#progress.level+1):false;}
  setPreferences(preferences){
    this.#assertWritable();if(!preferences||typeof preferences!=='object'||Object.entries(preferences).some(([k,v])=>!['sound','patterns'].includes(k)||typeof v!=='boolean'))throw new TypeError('Preferences support boolean sound and patterns fields.');
    Object.assign(this.#progress.preferences,preferences);this.emit('preferences-changed',{preferences:{...this.#progress.preferences}});this.#changed('preferences');
  }
  pause(){this.#assertWritable();if(this.#paused)return;this.#paused=true;this.emit('paused');this.emit('state-changed',{reason:'pause',state:this.getState()});}
  resume(){this.#assertWritable();if(!this.#paused)return;this.#paused=false;this.emit('resumed');this.emit('state-changed',{reason:'resume',state:this.getState()});}
  destroy(){if(this.#destroyed)return;if(this.#dispatchDepth){if(!this.#destroyQueued){this.#destroyQueued=true;queueMicrotask(()=>this.destroy());}return;}this.#destroyed=true;this.emit('destroyed');}
}
