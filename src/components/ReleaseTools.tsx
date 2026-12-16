import {useEffect,useRef,useState} from 'react';
import {Search, CircleHelp, X, ChevronLeft, Folder, CheckSquare} from 'lucide-react';
import type {NavTabId,Task} from '../types';
import type {Project} from '../domain/planning';
import {normalizeText} from '../domain/planning';
import {formatDateKeyToPersian} from '../utils/persianDate';

const guide:Partial<Record<NavTabId, string[]>> = {
 dashboard:['پیشرفت امروز با تیک زدن کارها تغییر می‌کند. با + وسط نوار، کار جدیدی ثبت کن.','از قدم بعدی شروع کن یا روی جلسه تمرکز بزن. جزئیات امروز را فقط وقتی لازم داری باز کن.'],
 workspace:['کارها را با تیک کنار عنوان تکمیل کن؛ با لمس عنوان یا ویرایش، جزئیات را ببین.','در منوی فهرست‌ها، صندوق ورودی و لیست‌های شخصی‌ات را مدیریت کن. در ماتریس هم کارها را بر اساس اهمیت و فوریت دسته‌بندی کن.'],
 projects:['یک پروژه بساز و با + در همان پروژه، کار یا زیرپروژه اضافه کن.','کارهای پروژه را مستقیم در فهرست تیک بزن. کوهنورد متناسب با درصد تکمیل بالا می‌رود. مرحله‌ها و زیرپروژه‌ها برای مرتب‌سازی هستند.'],
 calendar:['روز دلخواه را در تقویم شمسی انتخاب کن تا کارهای آن روز نمایش داده شوند.','برای ثبت کار در تاریخ انتخاب‌شده از + استفاده کن.'],
 pomodoro:['زمان تمرکز را انتخاب کن، کار این جلسه را مشخص کن و تایمر را شروع کن.','می‌توانی فایل موسیقی خودت را انتخاب کنی یا در سکوت تمرکز کنی. زمان واقعی جلسه در گزارش‌ها ثبت می‌شود.'],
 deep_focus:['با تایمر تمرکز شروع کن یا فهرست کارهای اولویت‌دار را ببین.'],
 habits:['عادت روزانه یا هدف هفتگی بساز و هر روز انجام آن را علامت بزن.','با حرکت بین هفته‌ها، پیوستگی عادت را مرور کن.'],
 events:['قرار، امتحان یا رویداد را با تاریخ و ساعت ثبت کن.','برای دریافت اعلان در اندروید، زمان یادآوری و مجوز اعلان را تنظیم کن.'],
 analytics:['با انتخاب هفته، تعداد کارهای تمام‌شده و زمان واقعی تمرکزت را مرور کن.','روی روز نمودار بزن تا جزئیات همان روز را ببینی.'],
 more:['همه ابزارها از اینجا در دسترس‌اند. با جست‌وجو، بخش موردنظر را پیدا کن.','با شخصی‌سازی منو، میانبرهای دلخواه را تنظیم کن.'],
 customize:['جای نمایش قابلیت‌ها را انتخاب کن و ترتیب آن‌ها را تغییر بده.'],
 useful_info:['یادداشت و ایده‌هایت را ثبت کن. ایده را می‌توانی به کار تبدیل کنی.'],
 ideas:['ایده‌های خود را ذخیره کن و در صورت نیاز آن‌ها را به کار تبدیل کن.'],
 sync:['تم و صدای اعلان‌ها را تنظیم کن. برای مرور راهنماهای بخش‌ها از تنظیمات راهنما استفاده کن.','از داده‌ها نسخه پشتیبان بگیر و فایل را در جای امن نگه دار. اطلاعات برنامه روی دستگاه ذخیره می‌شود.'],
};
const seenKey='valorost.guide.seen.v1';
const readSeen=():string[]=>{try {const v=JSON.parse(localStorage.getItem(seenKey)??'[]');return Array.isArray(v)?v:[];}catch{return [];}};
const saveSeen=(value:string[])=>{try{localStorage.setItem(seenKey,JSON.stringify(value));}catch{/* optional preference */}};
export function ReleaseTools({tab,tasks,projects,onTask,onProject,enabled,onMotion,motionEnabled}:{
 tab:NavTabId; tasks:Task[]; projects:Project[]; onTask:(task:Task)=>void; onProject:(id:string)=>void; enabled:boolean;
 onMotion:(value:boolean)=>void; motionEnabled:boolean;
}) {
 const [seen,setSeen]=useState(readSeen);
 const [step,setStep]=useState(0);
 const [manual,setManual]=useState(false);
 const [query,setQuery]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const input=useRef<HTMLInputElement>(null);
 const steps=guide[tab]??[];
 const openGuide=enabled&&steps.length>0&&(manual||(!seen.includes('*')&&!seen.includes(tab)));
 const dismiss=(all=false)=>{const updated=[...new Set([...seen,all?'*':tab])];setSeen(updated);saveSeen(updated);setManual(false);setStep(0);};
 useEffect(()=>{setManual(false);setStep(0);},[tab]);
 const openSearch=()=>{setQuery('');if(!dialog.current?.open){dialog.current?.showModal();input.current?.focus();}};
 useEffect(()=>{
   function key(e:KeyboardEvent){if(enabled&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('[aria-modal=true],dialog[open]')){e.preventDefault();openSearch();}}
   window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[enabled]);
 const q=normalizeText(query);
 const projectById=new Map(projects.map(p=>[p.id,p]));
 const matches= q ? tasks.filter(t=>!t.deletedAt&&normalizeText([t.title,t.description,t.projectId?projectById.get(t.projectId)?.title:'',...(t.tags??[])].filter(Boolean).join(' ')).includes(q)).slice(0,40):[];
 const matchingProjects=q?projects.filter(p=>normalizeText(p.title+' '+p.description).includes(q)).slice(0,20):[];
 if(!enabled)return null;
 return <>
   <div className="vr-release-tools">
     <button type="button" onClick={openSearch}><Search size={16}/>جست‌وجو</button>
     <button type="button" onClick={()=>{setManual(true);setStep(0);}} aria-label="راهنمای این بخش"><CircleHelp size={17}/>راهنما</button>
   </div>
   {openGuide && <section className="vr-guide" aria-label="آموزش این بخش">
      <div className="vr-guide-head"><CircleHelp size={18}/><strong>راهنمای این بخش</strong><small>{Math.min(step+1,steps.length)} / {steps.length}</small><button onClick={()=>dismiss()} aria-label="رد کردن آموزش"><X size={18}/></button></div>
      <p>{steps[Math.min(step,steps.length-1)]}</p>
      <div className="vr-guide-actions"><button onClick={()=>dismiss()}>رد کردن</button>{step>0&&<button onClick={()=>setStep(s=>s-1)}>قبلی</button>}<button className="vr-guide-primary" onClick={()=>step+1>=steps.length?dismiss():setStep(s=>s+1)}>{step+1>=steps.length?'تمام':'بعدی'}</button></div>
   </section>}
   {tab==='sync'&&<section className="vr-guide vr-release-settings"><strong>راهنما و حرکت</strong><label><input type="checkbox" checked={motionEnabled} onChange={event=>onMotion(event.target.checked)}/>انیمیشن کوهنورد</label><div className="vr-guide-actions"><button onClick={()=>{saveSeen([]);setSeen([]);setStep(0);}}>نمایش دوباره راهنماها</button><button onClick={()=>dismiss(true)}>غیرفعال‌کردن آموزش خودکار</button></div></section>}
   <dialog className="vr-picker vr-search-dialog" ref={dialog} aria-label="جست‌وجوی سراسری" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
     <div><header><strong>جست‌وجوی سراسری</strong><button aria-label="بستن جست‌وجو" onClick={()=>dialog.current?.close()}><X size={19}/></button></header>
       <input ref={input} type="search" aria-label="جست‌وجوی کار و پروژه" placeholder="نام کار یا پروژه…" value={query} onChange={event=>setQuery(event.target.value)}/>
       <div className="vr-search-results">
         {matchingProjects.map(p=><button key={p.id} onClick={()=>{dialog.current?.close();onProject(p.id);}}><Folder size={18}/><span><strong>{p.title}</strong><small>{p.parentProjectId?'زیرپروژه':'پروژه'}{p.archived?' · آرشیو':''}</small></span><ChevronLeft size={16}/></button>)}
         {matches.map(t=><button key={t.id} onClick={()=>{dialog.current?.close();onTask(t);}}><CheckSquare size={18}/><span><strong>{t.title}</strong><small>{t.projectId?projectById.get(t.projectId)?.title+' · ':''}{t.targetDate?formatDateKeyToPersian(t.targetDate):"بدون تاریخ"} · {t.completed?'انجام‌شده':t.status==='archived'?'آرشیو':'در انتظار'}</small></span><ChevronLeft size={16}/></button>)}
         {!q&&<p>با نوشتن نام، کار یا پروژه را پیدا کن.</p>}
         {q&&!matches.length&&!matchingProjects.length&&<p>نتیجه‌ای پیدا نشد.</p>}
       </div>
     </div>
   </dialog>
 </>;
}
