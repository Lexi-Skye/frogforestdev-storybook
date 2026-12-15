// Local illustrations remain separate from progression and interface code.
const names=['orchid','marigold','fern','rose','dewdrop','ember','moonflower','chamomile','iris','poppy'];
export const portraitUrl=essence=>new URL(`../assets/portraits/${names[essence]}.webp`,import.meta.url).href;
