import {generate, clone, getLevelConfig, classicConfig, MAX_ESSENCES} from '../engine.js';

export const GAME_ID = 'botanical-alchemist';
export const SCHEMA_VERSION = 3;
export const MAX_LEVEL = 1000000;
export const MAX_HISTORY = 2000;
export const copy = value => JSON.parse(JSON.stringify(value));
export function validLevel(level) {
  if (!Number.isSafeInteger(level) || level < 1 || level > MAX_LEVEL) throw new TypeError(`Level must be an integer between 1 and ${MAX_LEVEL}.`);
  return level;
}
export function validateBoard(board,config) {
  if (!Array.isArray(board) || board.length !== config.vials || board.some(a => !Array.isArray(a) || a.length > 4 || a.some(c => !Number.isInteger(c) || c < 0 || c >= config.colors))) throw new TypeError('Invalid vial arrangement.');
  for (let c=0;c<config.colors;c++) if(board.flat().filter(x=>x===c).length!==4) throw new TypeError('Each essence must have four drops.');
  return clone(board);
}
export function freshProgress(level=1, preferences={}) {
  validLevel(level);
  if((preferences.sound!==undefined&&typeof preferences.sound!=='boolean')||(preferences.patterns!==undefined&&typeof preferences.patterns!=='boolean'))throw new TypeError('Preferences must be booleans.');
  return {game:GAME_ID,schemaVersion:SCHEMA_VERSION,ruleset:'progressive-v4',level,board:generate(level),history:[],hintsRemaining:3,extraPipetteUsed:false,
    preferences:{sound:preferences.sound ?? true,patterns:preferences.patterns ?? false},
    rewards:[],completedLevels:[],bestScores:{}};
}
export function validateProgress(input) {
  if (!input || typeof input !== 'object' || input.game!==GAME_ID || ![1,2,SCHEMA_VERSION].includes(input.schemaVersion)) throw new TypeError('Unsupported game save or schema version.');
  const ruleset=input.schemaVersion===1?'classic-v1':input.ruleset;
  if(!['classic-v1','progressive-v2','progressive-v3','progressive-v4'].includes(ruleset))throw new TypeError('Unsupported puzzle ruleset.');
  const extraPipetteUsed=input.schemaVersion<3?false:input.extraPipetteUsed;
  if(typeof extraPipetteUsed!=='boolean')throw new TypeError('Invalid extra pipette status.');
  const level=validLevel(input.level),baseConfig=ruleset==='classic-v1'?classicConfig():getLevelConfig(level);
  const config={...baseConfig,vials:baseConfig.vials+Number(extraPipetteUsed)},board=validateBoard(input.board,config);
  if(!Array.isArray(input.history)||input.history.length>MAX_HISTORY)throw new TypeError('Invalid undo history.');
  const history=input.history.map(b=>validateBoard(b,config));
  if(!Number.isInteger(input.hintsRemaining)||input.hintsRemaining<0||input.hintsRemaining>3)throw new TypeError('Invalid hint count.');
  if(typeof input.preferences?.sound!=='boolean'||typeof input.preferences?.patterns!=='boolean')throw new TypeError('Invalid game preferences.');
  if(!Array.isArray(input.rewards)||input.rewards.length>10000||new Set(input.rewards).size!==input.rewards.length)throw new TypeError('Invalid reward ledger.');
  for(const id of input.rewards){
    if(typeof id!=='string'||!/^\d+:\d+$/.test(id))throw new TypeError('Invalid reward ID.');
    const [l,c]=id.split(':').map(Number);validLevel(l);if(c>=MAX_ESSENCES||id!==`${l}:${c}`)throw new TypeError('Noncanonical reward ID.');
  }
  if(!Array.isArray(input.completedLevels)||input.completedLevels.length>10000||new Set(input.completedLevels).size!==input.completedLevels.length)throw new TypeError('Invalid completion ledger.');
  input.completedLevels.forEach(validLevel);
  const scores=input.bestScores;
  if(!scores||typeof scores!=='object'||Array.isArray(scores)||Object.keys(scores).length!==input.completedLevels.length)throw new TypeError('Invalid score ledger.');
  const bestScores={};
  for(const l of input.completedLevels){if(!Object.hasOwn(scores,String(l))||!Number.isInteger(scores[l])||scores[l]<0||scores[l]>1000)throw new TypeError('Invalid best score.');bestScores[l]=scores[l];}
  return {game:GAME_ID,schemaVersion:SCHEMA_VERSION,ruleset,level,board,history,hintsRemaining:input.hintsRemaining,extraPipetteUsed,preferences:{sound:input.preferences.sound,patterns:input.preferences.patterns},rewards:[...input.rewards],completedLevels:[...input.completedLevels],bestScores};
}
