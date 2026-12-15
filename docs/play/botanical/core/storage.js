import {freshProgress,validateProgress,validLevel} from './progress.js';

// Synchronous adapter by design. For server/async storage, listen to progress-changed.
export function createLocalStorageAdapter(key='botanical-alchemist-v2',storage=globalThis.localStorage) {
  if(typeof key!=='string'||!key.length)throw new TypeError('A storage key is required.');
  return {
    load(){const raw=storage.getItem(key);return raw===null?undefined:validateProgress(JSON.parse(raw));},
    save(progress){storage.setItem(key,JSON.stringify(progress));},
    clear(){storage.removeItem(key);},
  };
}
export function migrateLegacyProgress(storage=globalThis.localStorage){
  const raw=storage.getItem('botanical-alchemist-v1');if(!raw)return undefined;
  const old=JSON.parse(raw),level=validLevel(Number(old.level)||1);
  const progress=freshProgress(level,{sound:!!old.sound,patterns:!!old.patterns});
  const garden=JSON.parse(storage.getItem('botanical-garden-v1')||'null');
  if(garden?.earned)progress.rewards=[...new Set(garden.earned)];
  return validateProgress(progress);
}
