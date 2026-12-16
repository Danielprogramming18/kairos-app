import {useState} from 'react';
import {Plus,Zap,CalendarDays,Users,Archive,ChevronLeft} from 'lucide-react';
import type {Task} from '../types';
import {getTodayKey,displayNumber} from '../utils/persianDate';
import {priorityColor} from '../utils/taskLists';
export const quadrants=[{title:'مهم و فوری',hint:'انجام بده',Icon:Zap},{title:'مهم و غیرفوری',hint:'زمان‌بندی کن',Icon:CalendarDays},{title:'فوری و غیرمهم',hint:'واگذار کن',Icon:Users},{title:'غیرمهم و غیرفوری',hint:'بازنگری کن',Icon:Archive}];
export function PriorityMatrix({tasks,onEdit,onAdd,onToggle}:{tasks:Task[];onEdit:(t:Task)=>void;onAdd:(q?:number)=>void;onToggle:(id:string)=>void}){
 const [selected,setSelected]=useState<number|null>(null),today=getTodayKey(),buckets=quadrants.map(()=>[] as Task[]);
 for(const t of tasks.filter(t=>!t.completed&&!t.deletedAt&&t.status!=='archived')){
  const urgent=!!t.targetDate&&t.targetDate<=today,important=t.priority<=2;
  const index=t.planning?.quadrant&&t.planning.quadrant>=1&&t.planning.quadrant<=4?t.planning.quadrant-1:important?(urgent?0:1):(urgent?2:3);
  buckets[index].push(t);
 }
 const row=(t:Task,i:number)=><div className="vr-matrix-task" key={t.id}><button className="vr-task-toggle" style={{'--task-priority':priorityColor(i+1)} as React.CSSProperties} aria-label={'تکمیل کار '+t.title} aria-pressed={false} onClick={()=>onToggle(t.id)}><span/></button><button type="button" onClick={()=>onEdit(t)}>{t.title}</button></div>;
 return <section className="valorost-priorities"><div className="vr-between"><h2>ماتریس اولویت‌ها</h2><button className="vr-icon" aria-label="افزودن کار در ماتریس" onClick={()=>onAdd(selected===null?undefined:selected+1)}><Plus size={19}/></button></div>
 <div className="valorost-matrix">{quadrants.map(({title,hint,Icon},i)=><article key={title} className={'vr-matrix-panel valorost-quadrant quadrant-'+i} onClick={e=>{if(e.target===e.currentTarget)setSelected(selected===i?null:i);}} style={{'--quadrant-color':priorityColor(i+1)} as React.CSSProperties}>
 <div className="vr-matrix-heading"><button type="button" aria-pressed={selected===i} onClick={()=>setSelected(selected===i?null:i)}><Icon size={16}/><span>{title}</span></button><button aria-label={'افزودن کار '+title} onClick={()=>onAdd(i+1)}><Plus size={18}/></button></div>
 <small>{hint} · {displayNumber(buckets[i].length)}</small>
 {buckets[i].slice(0,3).map(t=>row(t,i))}
 {!buckets[i].length&&<p className="vr-matrix-empty">بدون کار</p>}
 {buckets[i].length>3&&<button className="vr-more" onClick={()=>setSelected(i)}>همهٔ {displayNumber(buckets[i].length)} کار <ChevronLeft size={14}/></button>}
 </article>)}</div>
 {selected!==null&&<div className="valorost-glass valorost-matrix-list"><div className="vr-between"><h3>{quadrants[selected].title}</h3><button className="vr-more" onClick={()=>setSelected(null)}>بستن</button></div>{buckets[selected].length?buckets[selected].map(t=>row(t,selected)):<p>کاری در این بخش نیست.</p>}</div>}
 </section>;
}
