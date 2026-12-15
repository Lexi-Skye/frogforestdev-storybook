import {GameSession} from './core/session.js';
import {createView} from './ui/view.js';
export {GameSession} from './core/session.js';
export {createLocalStorageAdapter} from './core/storage.js';
export {validateProgress,freshProgress,GAME_ID,SCHEMA_VERSION} from './core/progress.js';
export {gardenProgress,habitats,growthName,portraitProgress,PORTRAIT_BLOOMS} from './core/garden.js';
export {createBackup,parseBackup,backupSummary,BACKUP_FORMAT,BACKUP_VERSION,MAX_BACKUP_BYTES} from './core/backup.js';

const instances=new WeakMap();
const isPromise=value=>value&&typeof value.then==='function';

/** Mount one isolated game. Importing this module never mounts a game or writes storage. */
export function createGame(container,options={}){
  if(!container||typeof container.attachShadow!=='function')throw new TypeError('Pass a DOM container element.');
  if(instances.has(container))throw new Error('This container already has a game. Destroy it before mounting again.');
  if(!['full','compact'].includes(options.chrome??'full'))throw new TypeError('chrome must be full or compact.');
  if(options.initialScreen!==undefined&&!['home','play','levels','garden'].includes(options.initialScreen))throw new TypeError('Invalid initialScreen.');
  if(options.onEvent!==undefined&&typeof options.onEvent!=='function')throw new TypeError('onEvent must be a function.');
  if(options.backupFiles&&(typeof options.backupFiles.save!=='function'||typeof options.backupFiles.open!=='function'))throw new TypeError('backupFiles must supply save(file) and open().');
  const adapter=options.storage||null,startupErrors=[];
  if(adapter&&(typeof adapter.load!=='function'||typeof adapter.save!=='function'))throw new TypeError('storage must supply synchronous load() and save(progress), or be false.');
  let initialProgress=options.initialProgress;
  if(initialProgress===undefined&&adapter){
    try{initialProgress=adapter.load();if(isPromise(initialProgress))throw new TypeError('Use synchronous adapters; handle async saves through progress-changed events.');}
    catch(error){startupErrors.push(error.message);initialProgress=undefined;}
  }
  let session;
  try{session=new GameSession({...options,initialProgress});}
  catch(error){if(options.initialProgress!==undefined||!adapter)throw error;startupErrors.push(error.message);session=new GameSession({...options,initialProgress:undefined});}
  const root=container.shadowRoot??container.attachShadow({mode:'open'});
  let destroyed=false;
  const view=createView(root,session,options);
  const forward=event=>{
    const envelope=event.detail;
    container.dispatchEvent(new CustomEvent('botanical-alchemist:event',{detail:JSON.parse(JSON.stringify(envelope)),bubbles:true,composed:true}));
    if(options.onEvent){try{options.onEvent(JSON.parse(JSON.stringify(envelope)));}catch(error){if(envelope.type!=='integration-error')session.emit('integration-error',{message:error.message});}}
  };
  session.addEventListener('game-event',forward);
  const persist=event=>{
    if(!adapter)return;
    try{const result=adapter.save(event.detail.data.progress);if(isPromise(result))throw new TypeError('Storage adapters must save synchronously.');session.emit('progress-saved',{reason:event.detail.data.reason,progress:session.exportProgress()});}
    catch(error){session.emit('persistence-error',{operation:'save',message:error.message});}
  };
  session.addEventListener('progress-changed',persist);
  const game={
    instanceId:session.instanceId,
    showScreen:screen=>view.showScreen(screen),getScreen:()=>view.getScreen(),
    getState:()=>session.getState(),exportProgress:()=>session.exportProgress(),
    importProgress:progress=>session.importProgress(progress),
    exportBackup:()=>session.exportBackup(),restoreBackup:text=>session.restoreBackup(text),
    startLevel:level=>session.startLevel(level),nextLevel:()=>session.nextLevel(),restart:()=>session.restart(),
    move:(from,to)=>session.move(from,to),undo:()=>session.undo(),hint:()=>session.hint(),addExtraPipette:()=>session.addExtraPipette(),
    pause:()=>session.pause(),resume:()=>session.resume(),setPreferences:p=>session.setPreferences(p),
    on:(type,fn)=>session.on(type,fn),
    addEventListener:(...args)=>session.addEventListener(...args),removeEventListener:(...args)=>session.removeEventListener(...args),
    destroy(){if(destroyed)return;destroyed=true;view.destroy();session.destroy();session.removeEventListener('game-event',forward);session.removeEventListener('progress-changed',persist);instances.delete(container);},
  };
  instances.set(container,game);
  game.ready=view.ready.then(()=>{
    if(destroyed)return game;
    startupErrors.forEach(message=>session.emit('persistence-error',{operation:'load',message}));
    session.emit('ready',{state:session.getState(),progress:session.exportProgress()});
    return game;
  });
  return game;
}
