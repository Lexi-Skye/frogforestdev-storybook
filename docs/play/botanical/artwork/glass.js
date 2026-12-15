import {uniform,top} from '../engine.js';
import {liquidMarkup} from './liquid.js';
import {colors} from './palette.js';

export function bottle(a,i,selected,patterns,extra=false) {
  const done=a.length===4&&uniform(a), desc=a.length?a.map(c=>colors[c].name).reverse().join(', '):'empty';
  const surface=186-a.length*27;
  return `<button class="vial ${selected===i?'selected':''} ${done?'complete':''} ${extra?'extra-pipette':''}" data-vial="${i}" aria-label="Vial ${i+1}, ${desc}, top to bottom${done?', complete, stoppered':', open neck'}${extra?', extra pipette':''}" aria-pressed="${selected===i}" aria-describedby="drag-instructions"><svg class="vial-art" viewBox="0 0 100 230" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs>
  <clipPath id="clip${i}"><path d="M40 48C40 62 19 61 19 85c0 23 14 73 19 91 4 15 20 15 24 0 5-18 19-68 19-91 0-24-21-23-21-37Z"/></clipPath>
  <linearGradient id="glass${i}"><stop stop-color="#fff5d3" stop-opacity=".64"/><stop offset=".1" stop-color="#fffae6" stop-opacity=".14"/><stop offset=".3" stop-color="#fff" stop-opacity=".015"/><stop offset=".66" stop-color="#dceac7" stop-opacity=".06"/><stop offset=".91" stop-color="#fffbdb" stop-opacity=".38"/><stop offset="1" stop-color="#d5c58c" stop-opacity=".6"/></linearGradient>
  <linearGradient id="shine${i}"><stop stop-color="#fffbe0" stop-opacity=".6"/><stop offset=".16" stop-color="#fff" stop-opacity=".15"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fffbe1" stop-opacity=".5"/></linearGradient>
  <linearGradient id="brass${i}"><stop stop-color="#6a431a"/><stop offset=".17" stop-color="#bd9140"/><stop offset=".36" stop-color="#fff0ad"/><stop offset=".53" stop-color="#b58029"/><stop offset=".76" stop-color="#f2d17c"/><stop offset="1" stop-color="#78501c"/></linearGradient>
  <linearGradient id="liquid${i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#071711" stop-opacity=".2"/></linearGradient>
  </defs><ellipse cx="50" cy="226" rx="25" ry="2.8" fill="#0005"/>
  <path d="M38 43v7C38 61 15 60 15 85c0 25 14 74 20 94 5 18 25 18 30 0 6-20 20-69 20-94 0-25-23-24-23-35v-7Z" fill="url(#glass${i})" stroke="#f3e5b6" stroke-opacity=".8" stroke-width="1.4"/>
  <path d="M40 51C40 65 20 63 20 86c0 24 15 75 19 91 4 12 18 12 22 0 4-16 19-67 19-91 0-23-20-21-20-35" fill="none" stroke="#fef6dc" stroke-opacity=".32" stroke-width=".65"/>
  <g clip-path="url(#clip${i})"><g class="liquid-contents">${liquidMarkup(a,i,patterns)}</g><path d="M16 44h68v146H16Z" fill="url(#shine${i})"/><path d="M23 71q-5 35 15 102" fill="none" stroke="#fffde2" stroke-opacity=".15" stroke-width="4"/></g>
  <path d="M33 64C15 77 27 125 33 145" stroke="#fffde9" stroke-opacity=".7" stroke-width="2.2" fill="none" stroke-linecap="round"/><path class="glass-glint" d="M28 76q-5 9-2 22" stroke="#fff" stroke-opacity=".82" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M69 65C84 79 72 133 66 153" stroke="#fff3cc" stroke-opacity=".42" stroke-width="1.1" fill="none"/><path d="M41 177q8 15 18 0" stroke="#f8e8b5" stroke-opacity=".6" stroke-width="1" fill="none"/>
  <path d="M36 43v4M64 43v4" stroke="#f6eac9" stroke-width="1.2"/>
  ${done?`<g class="stopper"><path d="M43 39V29h14v10" fill="url(#glass${i})" stroke="#f7e8ba" stroke-width="1"/><circle cx="50" cy="21" r="10" fill="url(#glass${i})" stroke="#ffedbb" stroke-width="1.2"/><path d="M44 19q0-5 6-5" fill="none" stroke="#fffcec" stroke-width="2" stroke-linecap="round"/><ellipse cx="50" cy="39" rx="10" ry="2" fill="#f0ddaa66"/></g>`:''}
  <rect x="35" y="40" width="30" height="5" rx="2" fill="url(#brass${i})" stroke="#e8cd87" stroke-width=".6"/>
  <ellipse class="vial-mouth" cx="50" cy="40" rx="12" ry="3" fill="${done?'#d6c59088':'#10261dcc'}" stroke="#f0d89d" stroke-width=".9"/>
  <path d="M39 191h22l-3 14H42Z" fill="url(#brass${i})" stroke="#deb96b" stroke-width=".7"/><ellipse cx="50" cy="191" rx="11" ry="2" fill="#f3d58d"/><path d="M43 205h14l-7 20Z" fill="url(#brass${i})" stroke="#d6b676" stroke-width=".6"/><path d="M49 206v15" stroke="#fff1ba" stroke-width="1" opacity=".8"/>
  </svg><span class="vial-label">${String(i+1).padStart(2,'0')}</span></button>`;
}
