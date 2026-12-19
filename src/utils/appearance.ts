export const SCENES = [
 {id:'mountain', title:'کوهستان', sky:'#8bbcf4', nightSky:'#020d1f'},
 {id:'forest', title:'جنگل مه‌آلود', sky:'#d5dce1', nightSky:'#062338'},
 {id:'ocean', title:'ساحل', sky:'#4b9fe6', nightSky:'#051328'},
 {id:'moon', title:'مهتاب', sky:'#020d1f', nightSky:'#021228'},
 {id:'plain', title:'ساده', sky:'#f3f1ef', nightSky:'#0b0b0c'}
] as const;
export const ACCENTS=[{id:'violet',title:'بنفش',light:'#6844ac',dark:'#a78bfa'},{id:'teal',title:'فیروزه‌ای',light:'#087e75',dark:'#5dd4c4'},{id:'blue',title:'آبی',light:'#315fba',dark:'#8bacf9'},{id:'green',title:'سبز',light:'#38784b',dark:'#93d1a1'},{id:'amber',title:'کهربایی',light:'#985719',dark:'#eac18a'},{id:'rose',title:'رز',light:'#a34665',dark:'#f3a5be'}] as const;
export type Appearance={motion:'auto'|'dynamic'|'still';scene:typeof SCENES[number]['id'];accent:typeof ACCENTS[number]['id'];oled:boolean;density:'compact'|'comfortable';text:'normal'|'large';marker:'climber'|'dot'};
export const APPEARANCE_KEY='valorost.appearance.v1';
export const DEFAULT_APPEARANCE:Appearance={motion:'auto',scene:'mountain',accent:'violet',oled:false,density:'compact',text:'normal',marker:'climber'};
export function normalizeAppearance(raw:unknown):Appearance {
 const r=(raw&&typeof raw==='object'?raw:{}) as Partial<Appearance>;
 return {motion:r.motion==='dynamic'||r.motion==='still'?r.motion:'auto',scene:SCENES.some(s=>s.id===r.scene)?r.scene!:DEFAULT_APPEARANCE.scene,accent:ACCENTS.some(a=>a.id===r.accent)?r.accent!:DEFAULT_APPEARANCE.accent,oled:r.oled===true,density:r.density==='comfortable'?'comfortable':'compact',text:r.text==='large'?'large':'normal',marker:r.marker==='dot'?'dot':'climber'};
}
export function readAppearance():Appearance {try{return normalizeAppearance(JSON.parse(localStorage.getItem(APPEARANCE_KEY)??'{}'));}catch{return {...DEFAULT_APPEARANCE};}}
export function saveAppearance(a:Appearance){try{localStorage.setItem(APPEARANCE_KEY,JSON.stringify(a));}catch{}}
export function applyAppearance(a:Appearance,root:HTMLElement=document.documentElement){for(const [k,v] of Object.entries(a))root.dataset[k]=String(v);}
