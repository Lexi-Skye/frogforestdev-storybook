import {validateProgress} from './progress.js';

export const BACKUP_FORMAT='botanical-alchemist-backup';
export const BACKUP_VERSION=1;
export const MAX_BACKUP_BYTES=8*1024*1024;
export const backupBytes=text=>new TextEncoder().encode(text).byteLength;
const validDate=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
export function backupSummary(progress){
  const p=validateProgress(progress);
  return {level:p.level,moves:p.history.length,vials:p.board.length,hintsRemaining:p.hintsRemaining,extraPipetteUsed:p.extraPipetteUsed,
    completedLevels:p.completedLevels.length,blooms:p.rewards.length,totalScore:Object.values(p.bestScores).reduce((sum,n)=>sum+n,0),ruleset:p.ruleset};
}
export function createBackup(progress,createdAt=new Date().toISOString()){
  if(!validDate(createdAt))throw new TypeError('Invalid backup date.');
  const p=validateProgress(progress),text=JSON.stringify({format:BACKUP_FORMAT,backupVersion:BACKUP_VERSION,createdAt,progress:p},null,2);
  if(backupBytes(text)>MAX_BACKUP_BYTES)throw new Error('This progress is too large for a backup file.');
  return {name:`botanical-alchemist-level-${p.level}-${createdAt.replace(/[:.]/g,'-')}.json`,text,createdAt,summary:backupSummary(p)};
}
export function parseBackup(text){
  if(typeof text!=='string')throw new TypeError('Choose a Botanical Alchemist JSON backup.');
  if(text.length>MAX_BACKUP_BYTES||backupBytes(text)>MAX_BACKUP_BYTES)throw new Error('That file is too large. Choose a backup smaller than 8 MB.');
  let data;try{data=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw new Error('That file could not be read. Choose an unedited Botanical Alchemist JSON backup.');}
  if(!data||typeof data!=='object')throw new Error('That file does not contain Botanical Alchemist progress.');
  let createdAt=null,input=data;
  if(data.format!==undefined){
    if(data.format!==BACKUP_FORMAT)throw new Error('That file belongs to a different application.');
    if(data.backupVersion!==BACKUP_VERSION)throw new Error('This backup format is not supported. Update the game before trying again.');
    if(!validDate(data.createdAt))throw new Error('The backup date is damaged. Choose another backup.');
    createdAt=data.createdAt;input=data.progress;
  }
  let progress;try{progress=validateProgress(input);}catch{throw new Error('The saved progress is damaged or uses a newer game version. Choose another backup, or update the game.');}
  return {createdAt,progress,summary:backupSummary(progress)};
}
