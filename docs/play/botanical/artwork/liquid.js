import {colors} from './palette.js';
import {bubblesMarkup} from './bubbles.js';
export const LIQUID_BOTTOM=186,LAYER_HEIGHT=27;
export function transferFrame(fromCount,toCount,amount,progress){const t=Math.max(0,Math.min(1,progress)),moved=amount*(t*t*(3-2*t));return {fromUnits:fromCount-moved,toUnits:toCount+moved};}
export function liquidMarkup(layers,id,patterns=false,units=layers.length,{bubbles=true,slosh=0,inflow=false,outflow=0}={}){
  const shadeId=typeof id==='number'?`liquid${id}`:id;
  const fill=Math.max(0,Math.min(layers.length,units));
  if(fill<=.001)return inflow?'<path class="liquid-inflow" d="M50 46V183"/>':'';
  const surface=LIQUID_BOTTOM-fill*LAYER_HEIGHT,topColor=layers[Math.ceil(fill)-1];
  const bands=layers.map((color,k)=>{
    const fraction=Math.max(0,Math.min(1,fill-k));if(fraction<.001)return '';
    const y=LIQUID_BOTTOM-(k+fraction)*LAYER_HEIGHT,height=fraction*LAYER_HEIGHT+.6;
    return `<g class="liquid-layer" data-essence="${color}"><rect x="16" y="${y}" width="68" height="${height}" fill="${colors[color].hex}" opacity=".91"/><rect x="16" y="${y}" width="68" height="${height}" fill="url(#${shadeId})"/><path class="liquid-meniscus" d="M16 ${y}Q50 ${y+3} 84 ${y}" fill="none" stroke="#fffce2" stroke-opacity=".43" stroke-width=".75"/>${patterns&&fraction>.6?`<text class="pattern-mark" x="50" y="${LIQUID_BOTTOM-k*LAYER_HEIGHT-8}" text-anchor="middle">${colors[color].mark}</text>`:''}</g>`;
  }).join('');
  return `${bands}<ellipse class="liquid-surface" cx="50" cy="${surface}" rx="35" ry="2.5" transform="rotate(${slosh} 50 ${surface})" fill="${colors[topColor].hex}" stroke="#fff8d9" stroke-opacity=".65" stroke-width=".7"/>${bubbles?bubblesMarkup(layers,id,fill):''}${outflow?`<path class="liquid-outflow" d="M${50+outflow*9} 45Q${50+outflow*12} 65 ${50+outflow*18} ${surface+3}" stroke="${colors[topColor].hex}"/>`:''}${inflow?`<path class="liquid-inflow" d="M50 46Q49 ${Math.max(51,surface-14)} 50 ${surface}" stroke="${colors[layers.at(-1)].hex}"/><ellipse class="liquid-impact" cx="50" cy="${surface}" rx="${7+Math.abs(slosh)*2}" ry="1.8" stroke="${colors[layers.at(-1)].hex}"/>`:''}`;
}
