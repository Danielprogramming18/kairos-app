import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {Task} from '../types';
import {getTodayKey,getTomorrowKey,displayNumber,formatDateKeyToPersian} from '../utils/persianDate';
import {groupTasks} from '../utils/taskLists';
import {usePlanning} from '../app/PlanningContext';
import {taskQuadrant,QUADRANT_COLORS} from '../utils/taskQuadrants';

export const quadrants=[{title:'مهم و فوری'},{title:'مهم و غیرفوری'},{title:'فوری و غیرمهم'},{title:'غیرمهم و غیرفوری'}];
export function PriorityMatrix({tasks,onEdit,onToggle,selected,onSelect}:{tasks:Task[];onEdit:(t:Task)=>void;onToggle:(id:string)=>void;selected:number|null;onSelect:(q:number|null)=>void}){
 const {state}=usePlanning(),today=getTodayKey();
 const buckets=quadrants.map(()=>[] as Task[]);
 for(const t of tasks.filter(t=>!t.completed&&!t.deletedAt&&t.status!=='archived'))buckets[taskQuadrant(t,today)-1].push(t);
 const row=(t:Task,i:number,detail=false)=><div className={detail?'vr-task-row':'vr-matrix-task'} key={t.id}><div className={detail?'vr-task-line':'vr-matrix-task-line'}><button type="button" className="vr-task-toggle" style={{'--task-priority':QUADRANT_COLORS[i]} as React.CSSProperties} aria-label={'تکمیل کار '+t.title} aria-pressed={false} onClick={()=>onToggle(t.id)}><span/></button><button type="button" className="vr-task-title" onClick={()=>onEdit(t)}><strong>{t.title}</strong>{detail&&<small>{[state.projects.find(p=>p.id===t.projectId)?.title??state.taskLists?.find(l=>l.id===t.planning?.listId)?.title??'صندوق ورودی',t.targetDate?formatDateKeyToPersian(t.targetDate):''].filter(Boolean).join(' · ')}</small>}</button></div></div>;
 if(selected!==null&&selected>=1&&selected<=4){
   const i=selected-1,groups=groupTasks(buckets[i],today,getTomorrowKey());
   return <section className="vr-matrix-detail" style={{'--quadrant-color':QUADRANT_COLORS[i]} as React.CSSProperties}><button type="button" className="vr-matrix-back" onClick={()=>onSelect(null)}><ChevronRight size={21}/>ماتریس اولویت‌ها</button><h2>{quadrants[i].title}</h2><p className="text-sm text-token-secondary">{displayNumber(buckets[i].length)} کار</p>{groups.map(g=><section key={g.id} className="vr-task-group"><div className="vr-group-header"><strong>{g.title}</strong><small>{displayNumber(g.tasks.length)}</small></div><div className="vr-task-list">{g.tasks.map(t=>row(t,i,true))}</div></section>)}{!groups.length&&<p className="vr-list-empty">کاری در این بخش نیست.</p>}</section>;
 }
 return <section className="valorost-priorities" aria-label="ماتریس اولویت‌ها"><div className="valorost-matrix">{quadrants.map(({title},i)=><article key={title} className={'vr-matrix-panel valorost-quadrant quadrant-'+i} style={{'--quadrant-color':QUADRANT_COLORS[i]} as React.CSSProperties}>
 <button type="button" className="vr-quadrant-open" aria-label={'باز کردن '+title} onClick={()=>onSelect(i+1)}><strong>{title}</strong><ChevronLeft size={17}/></button>
 <small>{displayNumber(buckets[i].length)} کار</small>
 {buckets[i].slice(0,4).map(t=>row(t,i))}
 <button type="button" className="vr-matrix-space" aria-label={'مشاهدهٔ همهٔ کارهای '+title} onClick={()=>onSelect(i+1)}>{buckets[i].length>4?'مشاهدهٔ همه':!buckets[i].length?'بدون کار':''}</button>
 </article>)}</div></section>;
}
