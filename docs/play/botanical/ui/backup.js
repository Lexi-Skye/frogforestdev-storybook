import {parseBackup,backupSummary,backupBytes} from '../core/backup.js';
import {createBrowserBackupFiles} from '../platform/backup-files.js';

export function createBackupPanel(root,session,{show,prepare,files}={}){
  const owned=!files,adapter=files??createBrowserBackupFiles(root.ownerDocument),abort=new AbortController();
  const $=selector=>root.querySelector(selector);let disposed=false,pending=false,persistenceFailed=false;
  const off=session.on('persistence-error',()=>{persistenceFailed=true;});
  const listen=(selector,fn)=>$(selector)?.addEventListener('click',fn,{signal:abort.signal});
  const summary=s=>`<dl class="backup-summary"><div><dt>Current puzzle</dt><dd>Level ${s.level}</dd></div><div><dt>Moves saved</dt><dd>${s.moves}</dd></div><div><dt>Levels restored</dt><dd>${s.completedLevels}</dd></div><div><dt>Garden blooms</dt><dd>${s.blooms}</dd></div><div><dt>Total score</dt><dd>${s.totalScore}</dd></div><div><dt>Extra pipette</dt><dd>${s.extraPipetteUsed?'Included':'Not added'}</dd></div></dl>`;
  function showHome(note='',error=false){
    if(disposed)return;
    show(`<div class="eyebrow">KEEP YOUR GARDEN CLOSE</div><h2>Backup & restore</h2><p>Save a file to keep your progress safe or carry it to another device. Your puzzle, undo history, garden and preferences travel together.</p>${summary(backupSummary(session.exportProgress()))}<button class="game-button" id="export-backup">Save backup file ↓</button><button class="game-button" id="import-backup">Choose backup to restore ↑</button><p class="backup-status ${error?'error':''}" id="backup-status" role="status"></p>`);
    $('#backup-status').textContent=note;
    listen('#export-backup',save);listen('#import-backup',openFile);
  }
  function disable(){['#export-backup','#import-backup'].forEach(id=>{if($(id))$(id).disabled=true;});}
  async function save(){
    if(pending||disposed)return;pending=true;disable();
    try{
      const file=session.exportBackup();session.emit('backup-created',{createdAt:file.createdAt,summary:file.summary});const result=await adapter.save(file);if(disposed)return;
      if(!result){showHome('Backup cancelled. You can save a file whenever you are ready.');return;}
      session.emit('backup-exported',{...result,bytes:backupBytes(file.text),summary:file.summary});
      showHome(result.status==='saved'?'Backup saved. Keep the file somewhere you can find it on your other device.':'Backup download started. Keep the downloaded JSON file somewhere safe.');
    }catch(error){if(!disposed){session.emit('backup-error',{operation:'export',message:error.message});showHome(`The backup could not be saved. ${error.message}`,true);}}
    finally{pending=false;}
  }
  async function openFile(){
    if(pending||disposed)return;pending=true;disable();
    try{const file=await adapter.open();if(disposed)return;if(!file){showHome('No file selected. Your current progress is kept.');return;}preview(file.text);}
    catch(error){if(!disposed){session.emit('backup-error',{operation:'import',message:error.message});showHome(error.message,true);}}
    finally{pending=false;}
  }
  function preview(text){
    const backup=parseBackup(text);
    show(`<div class="eyebrow">A GARDEN TO RETURN TO</div><h2>Restore this progress?</h2><p id="backup-date"></p>${summary(backup.summary)}<p>This replaces the progress currently on this device. Check that this is the garden you want to restore.</p><button class="game-button" id="confirm-backup">Restore this backup</button><button class="game-button" id="cancel-backup">Keep my current progress</button>`);
    $('#backup-date').textContent=backup.createdAt?`Backup made ${new Date(backup.createdAt).toLocaleString()}.`:'A previous game save. The saved date is unavailable.';
    listen('#cancel-backup',()=>showHome('Restore cancelled. Your current progress is kept.'));
    listen('#confirm-backup',()=>{
      if(disposed||pending)return;
      const previous=session.exportProgress();persistenceFailed=false;
      try{
        session.restoreBackup(text);if(disposed)return;prepare();
        show(`<div class="eyebrow">WELCOME BACK TO YOUR GREENHOUSE</div><h2>Progress restored.</h2><p>${persistenceFailed?'The progress is loaded, but this device could not save it. Keep your backup file and check available storage.':'Your puzzle and garden are ready, just as you left them.'}</p><button class="game-button" id="finish-backup">Back to backups</button><button class="game-button" id="undo-backup">Undo this restore</button>`);
        listen('#finish-backup',()=>showHome());
        listen('#undo-backup',()=>{persistenceFailed=false;session.importProgress(previous);prepare();session.emit('backup-restore-undone',{summary:backupSummary(previous)});showHome(persistenceFailed?'Your previous progress is loaded, but this device could not save it. Keep a backup file.':'Your previous progress has been put back.',persistenceFailed);});
      }catch(error){showHome(error.message,true);}
    });
  }
  return {isActive:()=>pending||!!root.querySelector('#modal[open] #export-backup, #modal[open] #confirm-backup, #modal[open] #finish-backup'),open(){if(disposed||pending)return;prepare();showHome();},destroy(){disposed=true;abort.abort();off();if(owned)adapter.destroy?.();}};
}
