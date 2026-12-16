import {useState} from 'react';
import {Check,ChevronLeft,ChevronRight,Edit3,Leaf,Plus,Search,Trash2,Pause,Play} from 'lucide-react';
import {HabitIcon} from './HabitIcon';
import type {Habit} from '../types';
import {getWeekDays,getTodayKey,displayNumber,formatDateKeyToPersian} from '../utils/persianDate';
import {isHabitEligibleOnDate,calculateStreaks,calculateHabitWindowRate,computeDailyHabitProgress} from '../utils/habitStreaks';
import {normalizeText} from '../domain/planning';
export const HABIT_CATEGORIES:Record<string,{label:string;iconName:string;color:string}>={
 all:{label:'همه عادت‌ها',iconName:'layers',color:'#6366f1'},health:{label:'سلامتی و بهداشت',iconName:'heart-pulse',color:'#10b981'},learning:{label:'مطالعه و یادگیری',iconName:'book-open',color:'#3b82f6'},work:{label:'کار و بهره‌وری',iconName:'briefcase',color:'#8b5cf6'},mindfulness:{label:'ذهن‌آگاهی و نظم',iconName:'sparkles',color:'#f59e0b'},finance:{label:'مدیریت مالی',iconName:'wallet',color:'#ec4899'}
};
interface Props{habits:Habit[];onToggleHabitDay:(id:string,date:string)=>void;onOpenHabitModal:(id?:string)=>void;onOpenDeleteModal:(id:string,title:string)=>void;onPause:(habit:Habit)=>void;}
export function HabitsView({habits,onToggleHabitDay,onOpenHabitModal,onOpenDeleteModal,onPause}:Props) {
 const today=getTodayKey(),[offset,setOffset]=useState(0),[picked,setPicked]=useState(today),[query,setQuery]=useState(''),[expanded,setExpanded]=useState<string|null>(null),[paused,setPaused]=useState(false),[category,setCategory]=useState('all');
 const week=getWeekDays(offset),day=week.some(d=>d.key===picked)?picked:week[0].key;
 const active=habits.filter(h=>!h.archived&&!h.deletedAt),progress=computeDailyHabitProgress(active,day,today);
 const shown=(paused?habits.filter(h=>h.archived):active.filter(h=>isHabitEligibleOnDate(h,day,today))).filter(h=>(category==='all'||h.category===category)&&normalizeText(h.title).includes(normalizeText(query)));
 return <div className="vr-habits">
 <div className="vr-between"><h2>عادت‌ها</h2><button className="vr-icon" aria-label="افزودن عادت جدید" onClick={()=>onOpenHabitModal()}><Plus size={20}/></button></div>
 <div className="vr-setting-panel"><div className="vr-between"><button className="vr-icon" aria-label="هفتهٔ قبل" onClick={()=>setOffset(n=>n-1)}><ChevronRight size={18}/></button><button className="vr-more" onClick={()=>{setOffset(0);setPicked(today);}}>امروز</button><button className="vr-icon" aria-label="هفتهٔ بعد" disabled={offset>=0} onClick={()=>setOffset(n=>n+1)}><ChevronLeft size={18}/></button></div>
 <div className="vr-week-strip">{week.map(d=>{const p=computeDailyHabitProgress(active,d.key,today);return <button key={d.key} disabled={d.key>today} aria-pressed={d.key===day} onClick={()=>setPicked(d.key)}><small>{d.weekdayFull.slice(0,1)}</small><b>{d.dayNumber}</b><i className={p.eligibleCount&&p.ratePercent===100?'vr-day-complete':p.doneCount?'':'invisible'}/></button>})}</div>
 <div className="vr-habit-day"><span>{formatDateKeyToPersian(day)}</span><strong>{displayNumber(progress.doneCount)} از {displayNumber(progress.eligibleCount)}</strong></div><progress value={progress.doneCount} max={progress.eligibleCount||1}/></div>
 <div className="vr-between vr-habit-filters"><div className="valorost-work-tabs"><button aria-pressed={!paused} onClick={()=>setPaused(false)}>فعال</button><button aria-pressed={paused} onClick={()=>setPaused(true)}>متوقف‌شده</button></div><select aria-label="دسته‌بندی عادت‌ها" value={category} onChange={e=>setCategory(e.target.value)}>{Object.entries(HABIT_CATEGORIES).map(([id,c])=><option key={id} value={id}>{c.label}</option>)}</select></div>
 {habits.length>5&&<label className="vr-menu-search"><Search size={16}/><input aria-label="جست‌وجوی عادت" placeholder="جست‌وجو" value={query} onChange={e=>setQuery(e.target.value)}/></label>}
 {!shown.length?<div className="vr-list-empty" data-testid="habits-empty-state"><Leaf size={32}/><p>{query||category!=='all'?'عادتی با این فیلتر نیست.':paused?'عادت متوقف‌شده‌ای نیست':habits.length?'برای این روز عادت فعالی نداری.':'هنوز عادتی ثبت نکردی.'}</p>{!habits.length&&<button className="vr-primary" onClick={()=>onOpenHabitModal()}>ساخت اولین عادت</button>}</div>:<div className="vr-task-list vr-habit-list">
 {shown.map(h=>{const current=isHabitEligibleOnDate(h,day,today),done=!!h.completedDates[day],streak=calculateStreaks(h.completedDates,new Date(),h.weeklyGoal,{startDate:h.startDate,targetDaysOfWeek:h.targetDaysOfWeek}),rate=calculateHabitWindowRate(h,week.map(d=>d.key),today);return <article className="vr-task-row" key={h.id}><div className="vr-task-line">
 <span className="vr-habit-symbol" style={{color:h.color}}><HabitIcon value={h.emoji} className="w-6 h-6"/></span><button className="vr-task-title" aria-expanded={expanded===h.id} onClick={()=>setExpanded(expanded===h.id?null:h.id)}><strong>{h.title}</strong><small>{displayNumber(rate.doneCount)} از {displayNumber(rate.expectedCount)} در هفته</small></button>
 {!paused&&<button className="vr-task-toggle" aria-pressed={done} aria-label={(done?'لغو انجام ':'انجام ')+h.title} disabled={!current} onClick={()=>onToggleHabitDay(h.id,day)}><span>{done&&<Check size={16}/>}</span></button>}<button className="vr-more" onClick={()=>setExpanded(expanded===h.id?null:h.id)}>بیشتر</button></div>
 {expanded===h.id&&<div className="vr-task-detail"><div className="vr-week-strip">{week.map(d=><button key={d.key} disabled={paused||!isHabitEligibleOnDate(h,d.key,today)} aria-pressed={!!h.completedDates[d.key]} onClick={()=>onToggleHabitDay(h.id,d.key)}><small>{d.dayNumber}</small>{h.completedDates[d.key]?<Check size={16}/>:<span>–</span>}</button>)}</div><p>زنجیرهٔ فعلی: {streak.current} روز · بهترین: {streak.best} روز</p><div className="vr-task-tools flex flex-wrap gap-2"><button onClick={()=>onOpenHabitModal(h.id)}><Edit3 size={16}/>ویرایش</button><button onClick={()=>onPause(h)}>{paused?<Play size={16}/>:<Pause size={16}/>} {paused?'ازسرگیری':'توقف موقت'}</button><button onClick={()=>onOpenDeleteModal(h.id,h.title)}><Trash2 size={16}/>حذف</button></div></div>}
 </article>})}</div>}
 </div>;
}
