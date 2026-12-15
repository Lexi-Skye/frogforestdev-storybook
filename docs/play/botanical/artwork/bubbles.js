export function bubblesMarkup(a, i, units=a.length) {
  if (!a.length) return '';
  const surface = 186 - units * 27,start=186-Math.min(5,units*9);
  return `<g class="liquid-bubbles" style="--rise:${Math.max(1,start-surface-2)}px">${Array.from({length:6},(_,k)=>`<circle class="liquid-bubble" cx="${30+(k*13+i*7)%40}" cy="${start}" r="${.7+(k%3)*.4}" fill="#fff9d0" fill-opacity=".42" style="animation-delay:-${(k*.71+i*.39).toFixed(2)}s;animation-duration:${3.6+(k%3)*.8}s"/>`).join('')}</g>`;
}
