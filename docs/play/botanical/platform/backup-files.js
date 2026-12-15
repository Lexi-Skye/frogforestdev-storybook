import {MAX_BACKUP_BYTES} from '../core/backup.js';

// Browser file I/O is optional and owned by one mounted view. Android supplies
// its document-picker adapter from standalone.js; core logic stays platform-free.
export function createBrowserBackupFiles(doc){
  const win=doc.defaultView,urls=new Map();let pending=null,disposed=false;
  const release=url=>{win.URL.revokeObjectURL(url);clearTimeout(urls.get(url));urls.delete(url);};
  return {
    async save(file){
      if(disposed)throw new Error('The backup panel has closed.');
      const url=win.URL.createObjectURL(new win.Blob([file.text],{type:'application/json;charset=utf-8'}));
      const link=doc.createElement('a');link.href=url;link.download=file.name;link.hidden=true;doc.body.append(link);
      try{link.click();urls.set(url,setTimeout(()=>release(url),30000));}catch(error){release(url);throw error;}finally{link.remove();}
      return {method:'download',status:'requested'};
    },
    open(){
      if(disposed)return Promise.reject(new Error('The backup panel has closed.'));
      if(pending)return Promise.reject(new Error('A file chooser is already open.'));
      return new Promise((resolve,reject)=>{
        const input=doc.createElement('input');input.type='file';input.accept='.json,application/json,text/plain,application/octet-stream';input.hidden=true;doc.body.append(input);
        let focusTimer,finished=false;
        const finish=(result,error)=>{if(finished)return;finished=true;clearTimeout(focusTimer);win.removeEventListener('focus',onFocus);input.remove();pending=null;error?reject(error):resolve(result);};
        const onFocus=()=>{focusTimer=setTimeout(()=>{if(!input.files?.length)finish(null);},1000);};
        pending=()=>finish(null);
        input.addEventListener('cancel',()=>finish(null),{once:true});
        input.addEventListener('change',async()=>{
          clearTimeout(focusTimer);const file=input.files?.[0];if(!file){finish(null);return;}
          if(file.size>MAX_BACKUP_BYTES){finish(null,new Error('That file is too large. Choose a backup smaller than 8 MB.'));return;}
          try{const text=await file.text();finish({name:file.name,text});}catch{finish(null,new Error('The file could not be opened. Please try another backup.'));}
        },{once:true});
        win.addEventListener('focus',onFocus);try{input.click();}catch(error){finish(null,error);}
      });
    },
    destroy(){disposed=true;pending?.();[...urls.keys()].forEach(release);},
  };
}
export function createNativeBackupFiles(capacitor){
  if(!capacitor?.isNativePlatform())return undefined;
  const plugin=capacitor.registerPlugin('ProgressBackup');let disposed=false;
  return {
    async save(file){if(disposed)throw new Error('The backup panel has closed.');const result=await plugin.save({name:file.name,text:file.text});return result.cancelled?null:{method:'android',status:'saved'};},
    async open(){if(disposed)throw new Error('The backup panel has closed.');const result=await plugin.open();return result.cancelled?null:{name:result.name,text:result.text};},
    destroy(){disposed=true;},
  };
}
