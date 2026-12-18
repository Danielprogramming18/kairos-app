import React,{useEffect,useState} from 'react';
import {ArrowDownUp,ArrowUp,ArrowDown,CalendarDays,Check,ChevronDown,Edit2,Search,Timer,Trash2,X} from 'lucide-react';
import type {Task} from '../types';
import {getTodayKey,getTomorrowKey,formatDateKeyToPersian,displayNumber} from '../utils/persianDate';
import {normalizeText} from '../domain/planning';
import {groupTasks,priorityColor,taskMatchesList} from '../utils/taskLists';
import {usePlanning} from '../app/PlanningContext';
import {TaskListMenu} from './TaskListMenu';
import {PriorityMatrix,quadrants} from './PriorityMatrix';

interface Props {
 tasks:Task[];selectedDateKey?:string;activeDateFilter?:string|null;onClearDateFilter?:()=>void;
 onToggleTask:(id:string)=>void;onDeleteTask:(id:string)=>void;onEditTask:(task:Task)=>void;addRef:React.Ref<()=>void>;
 onOpenNewTaskModal:(date?:string,quadrant?:number,listId?:string)=>void;
 onStartFocusOnTask:(id:string,title:string,duration:number)=>void;onToggleSubtask:(id:string,step:string)=>void;onAddSubtask:(id:string,title:string)=>void;
 onMovePriority?:(id:string,direction:'up'|'down')=>void;
}
type Filter='all'|'today'|'overdue'|'tomorrow'|'custom'|'completed'|'upcoming'|'undated';
export function WorkspaceView({tasks,activeDateFilter,onClearDateFilter,onToggleTask,onDeleteTask,onEditTask,addRef,onOpenNewTaskModal,onStartFocusOnTask,onToggleSubtask,onAddSubtask,onMovePriority}:Props) {
 const {state:planning}=usePlanning(),lists=planning.taskLists??[];
 const today=getTodayKey(), tomorrow=getTomorrowKey();
 const filterForDate=(day?:string|null):Filter=>day===today?'today':day===tomorrow?'tomorrow':day?'custom':'all';
 const [filter,setFilter]=useState<Filter>(()=>filterForDate(activeDateFilter));
 const [scope,setScope]=useState('all');
 const matrixRoute=()=>{const p=new URLSearchParams(location.hash.split('?')[1]);const q=Number(p.get('quadrant'));return {matrix:p.get('view')==='priorities',quadrant:q>=1&&q<=4&&Number.isInteger(q)?q:null};};
 const [route,setRoute]=useState(matrixRoute);
 const {matrix,quadrant}=route;
 const [searchOpen,setSearchOpen]=useState(false);
 const [query,setQuery]=useState('');
 const [sort,setSort]=useState<'priority'|'date'|'title'>('priority');
 const [limit,setLimit]=useState(50);
 const [expanded,setExpanded]=useState<string|null>(null);
 const [folded,setFolded]=useState<Record<string,boolean>>({});
 const [step,setStep]=useState('');
 useEffect(()=>{const sync=()=>setRoute(matrixRoute());window.addEventListener('hashchange',sync);window.addEventListener('popstate',sync);return()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('popstate',sync);};},[]);
 useEffect(()=>{if(activeDateFilter){setFilter(filterForDate(activeDateFilter));setScope('all');}else setFilter(v=>v==='custom'?'all':v);},[activeDateFilter]);
 useEffect(()=>{if(!['all','inbox','projects'].includes(scope)&&!lists.some(l=>l.id===scope))setScope('all');},[scope,planning.taskLists]);
 useEffect(()=>{setExpanded(null);setFolded({});setLimit(50);},[scope,filter,query,sort]);
 const changeMatrix=(value:boolean,q:number|null=null)=>{const params=new URLSearchParams(location.hash.split('?')[1]);if(value)params.set('view','priorities');else params.delete('view');if(value&&q!==null)params.set('quadrant',String(q));else params.delete('quadrant');location.hash='/tasks'+(params.size?'?'+params:'');setRoute({matrix:value,quadrant:q});};
 const scoped=tasks.filter(t=>!t.deletedAt&&t.status!=='archived'&&taskMatchesList(t,scope,lists));
 const filtered=scoped.filter(t=>{
   const d=t.targetDate;
   const match=filter==='all'||filter==='today'&&d===today||filter==='tomorrow'&&d===tomorrow||filter==='custom'&&d===activeDateFilter||filter==='overdue'&&!t.completed&&!!d&&d<today||filter==='upcoming'&&d>tomorrow||filter==='undated'&&!d||filter==='completed'&&t.completed;
   return match&&(!query.trim()||normalizeText(t.title+' '+(t.description??'')).includes(normalizeText(query)));
 }).sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'fa'):sort==='date'?(a.targetDate||'9999').localeCompare(b.targetDate||'9999')||a.priority-b.priority:a.priority-b.priority);
 const listId=lists.some(l=>l.id===scope)?scope:undefined;
 const newDate=filter==='today'?today:filter==='tomorrow'?tomorrow:filter==='custom'&&activeDateFilter?activeDateFilter:filter==='undated'||scope==='inbox'||listId?'':today;
 React.useImperativeHandle(addRef,()=>()=>onOpenNewTaskModal(matrix?today:newDate,matrix?quadrant??undefined:undefined,matrix?undefined:listId));
 const filters:[Filter,string][]=[['all','همه'],['today','امروز'],['tomorrow','فردا'],['overdue','عقب‌افتاده'],['upcoming','پیش رو'],['undated','بدون تاریخ'],['completed','انجام‌شده']];
 if(activeDateFilter&&filterForDate(activeDateFilter)==='custom')filters.splice(1,0,['custom',formatDateKeyToPersian(activeDateFilter)]);
 const groups=groupTasks(filtered,today,tomorrow);
 let remaining=limit;
 return <div className="vr-workspace max-w-4xl mx-auto">
 {(!matrix||!quadrant)&&<div className="vr-text-tabs"><button aria-pressed={!matrix} onClick={()=>changeMatrix(false)}>فهرست کارها</button><button aria-pressed={matrix} onClick={()=>changeMatrix(true)}>ماتریس اولویت‌ها</button></div>}
 {matrix?<PriorityMatrix tasks={tasks} onEdit={onEditTask} onToggle={onToggleTask} selected={quadrant} onSelect={q=>changeMatrix(true,q)}/>:<>
 <div className="vr-workspace-toolbar">
   <TaskListMenu tasks={tasks} scope={scope} onSelect={id=>{setScope(id);setFilter('all');if(activeDateFilter)onClearDateFilter?.();}}/>
   <button type="button" className="vr-plain-icon" aria-label="جست‌وجوی کارها" aria-expanded={searchOpen} onClick={()=>{setSearchOpen(v=>!v);setQuery('');}}>{searchOpen?<X size={21}/>:<Search size={21}/>}</button>
   <label className="vr-sort" title="مرتب‌سازی"><ArrowDownUp size={18}/><select aria-label="مرتب‌سازی کارها" value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="priority">اولویت</option><option value="date">تاریخ</option><option value="title">نام</option></select></label>
 </div>
 {searchOpen&&<label className="vr-menu-search vr-task-search"><Search size={18}/><input autoFocus aria-label="جستجو در عنوان یا توضیحات کار" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="جست‌وجوی کارها"/></label>}
 {activeDateFilter&&<div data-testid="workspace-date-context-banner" className="vr-date-context"><CalendarDays size={16}/> {formatDateKeyToPersian(activeDateFilter)}<button aria-label="نمایش همهٔ کارها" onClick={()=>{onClearDateFilter?.();setFilter('all');}}><X size={18}/></button></div>}
 <div className="vr-filter-line"><label className="vr-filter-select"><select aria-label="فیلتر تاریخ کارها" value={filter} onChange={e=>{const id=e.target.value as Filter;if(activeDateFilter&&id!=='custom')onClearDateFilter?.();setFilter(id);}}>{filters.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><ChevronDown size={16}/></label>
 <span>{displayNumber(filtered.filter(t=>!t.completed).length)} باقی‌مانده</span></div>

 {!groups.length&&<div className="vr-list-empty"><Check size={30}/><p>کاری در این بخش نیست.</p></div>}
 {groups.map(g=>{
   const collapsed=folded[g.id]??(g.id==='completed'&&filter!=='completed'&&groups.length>1);
   const shown=collapsed?[]:g.tasks.slice(0,Math.max(0,remaining));
   remaining-=shown.length;
   return <section className="vr-task-group" key={g.id}><button className="vr-group-header" aria-expanded={!collapsed} onClick={()=>setFolded({...folded,[g.id]:!collapsed})}><strong>{g.title}</strong><small>{displayNumber(g.tasks.length)}</small><ChevronDown size={16} className={collapsed?'vr-collapsed':''}/></button>
   {!collapsed&&<div className="vr-task-list">{shown.map(task=>{
     const isOpen=expanded===task.id, subtasks=task.subtasks??[],list=lists.find(l=>l.id===task.planning?.listId);
     return <div key={task.id} className="vr-task-row">
       <div className="vr-task-line">
        <button type="button" className="vr-task-toggle" style={{'--task-priority':priorityColor(task.priority,task.planning?.quadrant)} as React.CSSProperties} aria-pressed={task.completed} aria-label={(task.completed?'بازگرداندن کار ':'تکمیل کار ')+task.title} onClick={()=>onToggleTask(task.id)}><span>{task.completed&&<Check size={14} strokeWidth={3}/>}</span></button>
        <button className="vr-task-title" type="button" onClick={()=>{setExpanded(isOpen?null:task.id);setStep('');}} aria-expanded={isOpen}><strong className={task.completed?'line-through text-token-muted':''}>{task.title}</strong>{(list&&scope!==list.id||g.id==='upcoming'||task.reminderTime)&&<small>{[scope!==list?.id?list?.title:undefined,g.id==='upcoming'?formatDateKeyToPersian(task.targetDate):undefined,task.reminderTime].filter(Boolean).join(' · ')}</small>}</button>

       </div>
       {isOpen&&<div className="vr-task-detail">
         <div className="text-xs text-token-secondary">{task.planning?.quadrant?quadrants[task.planning.quadrant-1]?.title:'اولویت '+displayNumber(task.priority)} · {task.targetDate?formatDateKeyToPersian(task.targetDate):'بدون تاریخ'} · {displayNumber(task.duration)} دقیقه</div>
         {task.description&&<p>{task.description}</p>}
         <div className="vr-task-tools flex flex-wrap gap-2">{!task.completed&&<button type="button" onClick={()=>onStartFocusOnTask(task.id,task.title,task.duration)}><Timer size={17}/>تمرکز</button>}{!task.completed&&onMovePriority&&<><button type="button" disabled={task.priority<=1} onClick={()=>onMovePriority(task.id,'up')} aria-label="افزایش اولویت"><ArrowUp size={16}/></button><button type="button" disabled={task.priority>=20} onClick={()=>onMovePriority(task.id,'down')} aria-label="کاهش اولویت"><ArrowDown size={16}/></button></>}<button type="button" aria-label={'ویرایش کار '+task.title} onClick={()=>onEditTask(task)}><Edit2 size={17}/>ویرایش</button><button type="button" aria-label={'حذف کار '+task.title} onClick={()=>onDeleteTask(task.id)}><Trash2 size={17}/>حذف</button></div>
         {subtasks.map(st=><label className="vr-step" key={st.id}><input type="checkbox" checked={st.completed} onChange={()=>onToggleSubtask(task.id,st.id)}/><span className={st.completed?'line-through':''}>{st.title}</span></label>)}
         <form className="vr-step-form" onSubmit={e=>{e.preventDefault();if(step.trim()){onAddSubtask(task.id,step.trim());setStep('');}}}><input aria-label="عنوان گام" value={step} onChange={e=>setStep(e.target.value)} placeholder="گام کوچک بعدی"/><button type="submit" disabled={!step.trim()}>افزودن گام</button></form>
       </div>}
     </div>;
   })}</div>}
   </section>;
 })}
 {groups.some(g=>!(folded[g.id]??(g.id==='completed'&&filter!=='completed'&&groups.length>1)))&&groups.filter(g=>!(folded[g.id]??(g.id==='completed'&&filter!=='completed'&&groups.length>1))).reduce((n,g)=>n+g.tasks.length,0)>limit&&<button className="vr-more" onClick={()=>setLimit(n=>n+50)}>نمایش بیشتر</button>}
 </>}
 </div>;
}
