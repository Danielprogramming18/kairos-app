import { SceneMotion } from './SceneMotion';
import {Check,RotateCcw} from 'lucide-react';
import {ACCENTS,SCENES,DEFAULT_APPEARANCE,type Appearance} from '../utils/appearance';
export function AppearanceSettings({value,onChange,motion,onMotion,night}:{night:boolean;value:Appearance;onChange:(a:Appearance)=>void;motion:boolean;onMotion:(a:boolean)=>void}){
 const set=<K extends keyof Appearance>(k:K,v:Appearance[K])=>onChange({...value,[k]:v});
 return <div className="vr-appearance">
 <div className="vr-between"><h3>فضای طبیعت</h3><button className="vr-more" onClick={()=>onChange({...DEFAULT_APPEARANCE})}><RotateCcw size={15}/>پیش‌فرض</button></div>
 <div className="vr-scene-grid">{SCENES.map(s=><button type="button" className="vr-scene-option" aria-pressed={value.scene===s.id} key={s.id} onClick={()=>set('scene',s.id)}><div className="vr-scene-sample" data-landscape={s.id}>
   {value.scene===s.id&&s.id!=='plain'&&<SceneMotion scene={s.id} surface="preview" night={night} mode={value.motion}/>}
   {value.scene===s.id&&<span><Check size={18}/></span>}</div><strong>{s.title}</strong></button>)}</div>
 <label className="vr-setting-switch">
   <span>کیفیت انیمیشن‌ها<small>{{auto:'متناسب با توان دستگاه',dynamic:'حرکت و جزئیات بیشتر',lite:'حرکت کمتر، با همان وضوح تصویر',still:'تصویر ثابت و بدون جلوه‌های حرکتی'}[value.motion]}</small></span>
   <select aria-label="کیفیت انیمیشن‌ها" value={value.motion} onChange={e=>set('motion',e.target.value as Appearance['motion'])}>
     <option value="auto">هوشمند</option>
     <option value="dynamic">کامل</option>
     <option value="lite">سبک</option>
     <option value="still">خاموش</option>
   </select>
 </label>
 <h3>رنگ اصلی</h3><div className="vr-palette vr-accent-palette">{ACCENTS.map(a=><button key={a.id} aria-label={a.title} aria-pressed={value.accent===a.id} style={{background:a.light}} onClick={()=>set('accent',a.id)}>{value.accent===a.id&&<Check size={19}/>}</button>)}</div>
 <div className="vr-theme-preview"><div><span className="vr-preview-check"><Check size={14}/></span>نمونهٔ کار امروز</div><div><span className="vr-preview-track"><i/></span>پیشرفت پروژه</div></div>
 <label className="vr-setting-switch"><span>مشکی خالص (OLED)<small>در حالت تاریک</small></span><input type="checkbox" checked={value.oled} onChange={e=>set('oled',e.target.checked)}/></label>
 <label className="vr-setting-switch"><span>فاصلهٔ بیشتر بین ردیف‌ها<small>{value.density==='comfortable'?'بازتر':'فشرده'} · کارها، یادداشت‌ها و منوها</small></span><input aria-label="فاصلهٔ بیشتر بین ردیف‌ها" type="checkbox" checked={value.density==='comfortable'} onChange={e=>set('density',e.target.checked?'comfortable':'compact')}/></label>
 <label className="vr-setting-switch"><span>نوشته‌های درشت‌تر</span><input type="checkbox" checked={value.text==='large'} onChange={e=>set('text',e.target.checked?'large':'normal')}/></label>
 <label className="vr-setting-switch"><span>حرکت کوه‌نورد</span><input type="checkbox" checked={motion} onChange={e=>onMotion(e.target.checked)}/></label>
 <label className="vr-setting-switch"><span>نشانگر پیشرفت</span><select aria-label="نشانگر پیشرفت" value={value.marker} onChange={e=>set('marker',e.target.value as Appearance['marker'])}><option value="climber">کوه‌نورد</option><option value="dot">نقطهٔ ساده</option></select></label>
 </div>;
}
