import {ProjectPath} from './ProgressGraphics';
import {Folder,ChevronLeft, ChevronRight, X, Layers, CheckSquare, Pencil, Check} from 'lucide-react';
import React,{useEffect,useRef,useImperativeHandle,useMemo,useState} from 'react';
import type {Task} from '../types';
import type {Project} from '../domain/planning';
import {priorityColor} from '../utils/taskLists';
import {displayNumber} from '../utils/persianDate';
import {createEntityId} from '../domain/models';
import {usePlanning} from '../app/PlanningContext';
import {taskRevisionSnapshot} from '../utils/scheduleView';
import {domainEntityToTask,usePlatform} from '../app/PlatformContext';

import {taskProgress} from '../utils/projectStages';
import {Field,PlanningShell} from './PlanningShared';

const uid=()=>createEntityId('plan');
function Progress({tasks}:{tasks:Task[]}) {
 const p=taskProgress(tasks);
 return p.total?<><progress value={p.completed} max={p.total}/><p>{p.completed} از {p.total} کار — <bdi dir="ltr">{p.percent}%</bdi></p></>:<p>هنوز کاری ثبت نشده است.</p>;
}
function StageEditor({project,stage,index,tasks,onRemove,onMove,onRename,busy}:{project:Project;stage:Project['stages'][number];index:number;tasks:Task[];onRemove:(destination:string)=>Promise<void>;onMove:(direction:number)=>void;onRename:(title:string)=>Promise<boolean>;busy:boolean}) {
 const [title,setTitle]=useState(stage.title),[confirm,setConfirm]=useState(false),[destination,setDestination]=useState('');
 useEffect(()=>setTitle(stage.title),[stage.title]);
 return <article className="kp-card"><div className="kp-actions"><Field label={`نام مرحله ${stage.title}`}><input value={title} onChange={e=>setTitle(e.target.value)}/></Field><button disabled={busy||!title.trim()||title===stage.title} onClick={()=>void onRename(title.trim())}>ذخیرهٔ نام مرحله</button><button aria-label={`مرحله ${stage.title} بالاتر`} disabled={busy||index===0} onClick={()=>onMove(-1)}>↑</button><button aria-label={`مرحله ${stage.title} پایین‌تر`} disabled={busy||index===project.stages.length-1} onClick={()=>onMove(1)}>↓</button><button disabled={busy} onClick={()=>setConfirm(!confirm)}>حذف مرحله</button></div><Progress tasks={tasks}/>{confirm&&<div className="kp-card"><p>خود کارها حذف نمی‌شوند.</p>{tasks.length>0&&<Field label="کارهای این مرحله به کجا منتقل شوند؟"><select value={destination} onChange={e=>setDestination(e.target.value)}><option value="">انتخاب کن</option><option value="__none">خارج‌کردن از مرحله</option>{project.stages.filter(s=>s.id!==stage.id).map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></Field>}<div className="kp-actions"><button disabled={busy||(tasks.length>0&&!destination)} onClick={()=>void onRemove(destination||'__none')}>تأیید انتقال کارها و حذف مرحله</button><button disabled={busy} onClick={()=>setConfirm(false)}>انصراف</button></div></div>}</article>;
}
export function ProjectsView({
 tasks, selectedProjectId, onSelectProject, onEdit, onAdd, addRef, onUpdateTask, onToggle, motionEnabled, marker
}: {
 tasks: Task[];
 selectedProjectId: string;
 onSelectProject: (id: string) => void;
 onEdit: (id: string) => void;
 onAdd: (projectId: string) => void;
 addRef: React.Ref<() => void>;
 onUpdateTask: (task: Task) => Promise<boolean>;
 onToggle: (id: string) => void;
 onFocus: (id:string,title:string,duration:number)=>void;
 motionEnabled: boolean;
 marker?:'climber'|'dot';
}) {
 const {state,change,refresh}=usePlanning();const {container}=usePlatform();
 const [projectTab,setProjectTab]=useState<'active'|'archived'|'all'>('active');
 const [taskFilter,setTaskFilter]=useState<'all'|'pending'|'done'>('all');
 const [stageTitle,setStageTitle]=useState('');
 const [saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const [mode,setMode]=useState<'choose'|'new'|'child'|'edit'>('choose');
 const [parentId,setParentId]=useState('');
 const [title,setTitle]=useState(''),[description,setDescription]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const project = state.projects.find(p => p.id === selectedProjectId);
 const selected = project?.id ?? '';
 const parent = state.projects.find(p => p.id === project?.parentProjectId);
 const eligibleParents = state.projects.filter(p => !p.parentProjectId && !p.archived);

 const subprojects = project ? state.projects.filter(p => p.parentProjectId === project.id) : [];
 const tasksByProject = useMemo(() => {
   const grouped = new Map<string, Task[]>();
   for (const task of tasks) {
     if (!task.projectId || task.deletedAt) continue;
     const group = grouped.get(task.projectId);
     if (group) group.push(task);
     else grouped.set(task.projectId, [task]);
   }
   return grouped;
 }, [tasks]);
 const own = tasksByProject.get(selected) ?? [];
 const progressTasks = [...own, ...subprojects.filter(child => projectTab === 'all' || child.archived === project?.archived).flatMap(child => tasksByProject.get(child.id) ?? [])];
 const activeOwn = own.filter(t=>t.status!=='archived');
 const filtered = activeOwn.filter(t => (taskFilter==='all'||(taskFilter==='done'?t.completed:!t.completed))).sort((a,b)=>Number(a.completed)-Number(b.completed)||a.priority-b.priority);
 useEffect(()=>{
   setStageTitle('');
   setMessage('');
   setTaskFilter('all');
   dialog.current?.close();
   window.scrollTo({top:0});
 },[selected]);
 function open(mode:'choose'|'edit') {
   setParentId(eligibleParents.find(p=>p.id===(parent?.id||selected))?.id || (eligibleParents.length===1 ? eligibleParents[0].id : ''));
   setMode(mode);
   setTitle(mode==='edit' ? project?.title || '' : '');
   setDescription(mode==='edit' ? project?.description || '' : '');
   dialog.current?.showModal();
 }
 useImperativeHandle(addRef,()=>()=>open('choose'));
 const create=async(e:React.FormEvent)=>{
   e.preventDefault();
   const name=title.trim();
   if(!name || saving || (mode==='child'&&!eligibleParents.some(p=>p.id===parentId))) return;
   const id=mode==='edit'?selected:uid();
   setSaving(true);
   try {
     const ok=await change(s=>{
       if(mode==='edit'){
         const item=s.projects.find(p=>p.id===id)!;
         item.title=name;
         item.description=description.trim();
       } else {
         s.projects.push({id,title:name,description:description.trim(),archived:false,stages:[],
           ...(mode==='child'?{parentProjectId:parentId}:{})});
       }
     });
     if(ok)dialog.current?.close();
     if(ok && mode!=='edit') onSelectProject(id);
   } finally {setSaving(false);}
 };
 const removeStage = async (stageId: string, destination: string) => {
   if (!project || saving) return;
   setSaving(true);
   setMessage('');
   try {
     const affected = own.filter(task => task.planning?.stageId === stageId);
     for (const task of affected) {
       const stageId = destination === '__none' ? undefined : destination;
       if (!await onUpdateTask({...task, planning: {...task.planning, stageId}})) {
         setMessage('انتقال کامل نشد. مرحله حفظ شد و کارهای منتقل‌شده در مقصد باقی ماندند.');
         return;
       }
     }
     const [fresh, entities] = await Promise.all([container.planning.getPlanning(), container.tasks.listTasks()]);
     const activeTasks = entities.map(domainEntityToTask).filter(task => !task.deletedAt);
     const owner = fresh.projects.find(item => item.id === project.id);
     if (!owner?.stages.some(stage => stage.id === stageId) ||
         (destination !== '__none' && !owner.stages.some(stage => stage.id === destination))) {
       throw Error('مرحلهٔ مبدأ یا مقصد تغییر کرده است. انتقال را دوباره بررسی کن.');
     }
     if (activeTasks.some(task => task.projectId === project.id && task.planning?.stageId === stageId)) {
       throw Error('کار تازه‌ای به این مرحله وصل شده است. فهرست کارها را دوباره بررسی کن.');
     }
     const projects = fresh.projects.map(item => item.id === owner.id
       ? {...item, stages: item.stages.filter(stage => stage.id !== stageId)}
       : item);
     await container.planning.savePlanning({...fresh, projects, revision: fresh.revision + 1}, {
       expectedRevision: fresh.revision, expectedTaskRevisions: taskRevisionSnapshot(activeTasks),
     });
       setMessage('مرحله حذف شد و کارها حفظ شدند.');
   } catch (error) {
     setMessage((error as Error).message);
   } finally {
     await refresh();
     setSaving(false);
   }
 };
 const visibleProjects = state.projects.filter(p => projectTab === 'all' || (projectTab === 'archived' ? p.archived : !p.archived));
 const visibleIds = new Set(visibleProjects.map(p => p.id));
 const overviewTasks = tasks.filter(task => task.projectId && visibleIds.has(task.projectId));
 const go=(id:string)=>onSelectProject(id);
 return <PlanningShell title="">
   <section className="valorost-project-overview" aria-label="فهرست پروژه‌ها">
     {project ? <div className="vr-project-top">
       <button className="vr-project-back" onClick={()=>go(parent?.id??'')}><ChevronRight size={20}/>{parent?.title||'همهٔ پروژه‌ها'}</button>
       <button className="vr-plain-icon" onClick={()=>open('edit')} aria-label="ویرایش پروژه"><Pencil size={19}/></button>
     </div> : <div className="vr-text-tabs">
       {([{id:'active',label:'فعال'},{id:'archived',label:'آرشیو'},{id:'all',label:'همه'}] as const).map(tab=>
        <button key={tab.id} aria-pressed={projectTab===tab.id} onClick={()=>setProjectTab(tab.id)}>{tab.label}</button>)}
     </div>}
     <ProjectPath key={project?.id??projectTab} motionEnabled={motionEnabled} marker={marker} project={project} tasks={project ? progressTasks : overviewTasks}/>
     {project ? <div className="vr-project-sections" key={selected}>
       <div className="vr-between vr-project-list-heading"><h3>کارها <small>{displayNumber(activeOwn.filter(t=>t.completed).length)} از {displayNumber(activeOwn.length)}</small></h3><select aria-label="فیلتر کارهای پروژه" value={taskFilter} onChange={e=>setTaskFilter(e.target.value as typeof taskFilter)}><option value="all">همه</option><option value="pending">انجام‌نشده</option><option value="done">انجام‌شده</option></select></div>
       <div className="vr-task-list">{filtered.map(t=><div className="vr-task-row" key={t.id}><div className="vr-task-line">
           <button type="button" className="vr-task-toggle" aria-pressed={t.completed} aria-label={(t.completed?'بازگرداندن کار ':'تکمیل کار ')+t.title} style={{'--task-priority':priorityColor(t.priority,t.planning?.quadrant)} as React.CSSProperties} onClick={()=>onToggle(t.id)}><span>{t.completed&&<Check size={14}/>}</span></button>
           <button type="button" className="vr-task-title" onClick={()=>onEdit(t.id)}><strong className={t.completed?'line-through text-token-muted':''}>{t.title}</strong></button>
       </div></div>)}</div>
       {!filtered.length && <p className="vr-project-empty">{activeOwn.length?'کاری مطابق فیلتر نیست.':project.archived?'کاری در این بخش نیست.':'برای ثبت کار از + استفاده کن.'}</p>}
       {subprojects.length>0&&<div className="vr-subprojects"><h3>زیرپروژه‌ها</h3>
         {subprojects.map(item=><button type="button" className="vr-project-summary-clean" key={item.id} onClick={()=>go(item.id)}>
           <Folder size={22}/><span><strong>{item.title}</strong>{item.archived&&<small>آرشیوشده</small>}</span><bdi>{taskProgress(tasksByProject.get(item.id)??[]).percent??0}%</bdi><ChevronLeft size={17}/>
         </button>)}
       </div>}
     </div> : <>
       <div className="valorost-project-list">{visibleProjects.filter(p=>!p.parentProjectId || !visibleIds.has(p.parentProjectId)).map(p=>{
         const children=visibleProjects.filter(c=>c.parentProjectId===p.id);
         const progress=taskProgress([...(tasksByProject.get(p.id)??[]),...children.flatMap(c=>tasksByProject.get(c.id)??[])]);
         return <button type="button" key={p.id} className="vr-project-summary-clean valorost-project-summary" onClick={()=>onSelectProject(p.id)}>
           <Folder size={22}/><span><strong>{p.title}</strong><small>{p.parentProjectId?'زیرپروژه · ':''}{progress.total?displayNumber(progress.completed)+' از '+displayNumber(progress.total)+' کار':'بدون کار'}</small></span><bdi>{progress.total?(progress.percent??0)+'%':'—'}</bdi><ChevronLeft size={17}/>
         </button>
       })}</div>
       {!visibleProjects.length&&<p className="vr-project-empty">{projectTab==='archived'?'آرشیو خالی است.':'با + اولین پروژه‌ات را بساز.'}</p>}
     </>}
   </section>
   <dialog className="vr-picker vr-project-menu" ref={dialog} aria-label="مدیریت پروژه"
     onClick={e=>{if(e.target===e.currentTarget) dialog.current?.close();}}>
     <div>
       <header><strong>{mode==='choose'?'افزودن':mode==='edit'?'ویرایش':mode==='child'?'زیرپروژهٔ جدید':'پروژهٔ جدید'}</strong>
         <button type="button" aria-label="بستن" onClick={()=>dialog.current?.close()}><X size={18}/></button>
       </header>
       {mode==='choose' ? <div className="vr-options">
         {!project?.archived && <button onClick={()=>{
           dialog.current?.close();
           onAdd(selected);
         }}><CheckSquare size={19}/>{project?'کار در همین پروژه':'کار جدید'}</button>}
         <button onClick={()=>setMode('new')}><Folder size={19}/>پروژهٔ جدید</button>
         {eligibleParents.length>0 && (!project||!parent&&!project.archived) && <button onClick={()=>setMode('child')}><Layers size={19}/>افزودن زیرپروژه</button>}
       </div> : <form onSubmit={create}>
         {mode==='child' && <Field label="پروژهٔ مادر"><select required value={parentId} onChange={e=>setParentId(e.target.value)}>
            <option value="">انتخاب پروژه</option>
            {eligibleParents.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
         </select></Field>}
         <Field label={mode==='child'||(mode==='edit'&&parent)?'نام زیرپروژه':'نام پروژه'}>
           <input autoFocus required value={title} onChange={e=>setTitle(e.target.value)}/>
         </Field>
         <Field label="توضیح (اختیاری)"><input value={description} onChange={e=>setDescription(e.target.value)}/></Field>
         <button type="submit" disabled={!title.trim()||saving||(mode==='child'&&!parentId)}>
           {mode==='edit'?'ذخیره':mode==='child'?'ساخت زیرپروژه':'ساخت پروژه'}
         </button>
       </form>}
       {mode==='edit'&&project&&<div className="vr-project-admin">
         <button type="button" className="kp-link" disabled={saving} onClick={()=>void change(s=>{s.projects.find(p=>p.id===selected)!.archived=!project.archived;}).then(ok=>{if(ok){dialog.current?.close();setProjectTab(project.archived?'active':'archived');onSelectProject('');}})}>{project.archived?'بازگرداندن پروژه':'بایگانی پروژه'}</button>
         {project.stages.length>0&&<details><summary>مدیریت مرحله‌ها</summary><form className="kp-actions" onSubmit={async e=>{e.preventDefault();if(stageTitle.trim()&&await change(s=>{s.projects.find(p=>p.id===selected)!.stages.push({id:uid(),title:stageTitle.trim()});}))setStageTitle('');}}><Field label="مرحلهٔ جدید"><input required value={stageTitle} onChange={e=>setStageTitle(e.target.value)}/></Field><button>افزودن مرحله</button></form>{project.stages.map((stage,index)=><StageEditor key={stage.id} project={project} stage={stage} index={index} tasks={own.filter(t=>t.planning?.stageId===stage.id)} busy={saving} onMove={direction=>void change(s=>{const a=s.projects.find(p=>p.id===selected)!.stages;[a[index],a[index+direction]]=[a[index+direction],a[index]];})} onRename={name=>change(s=>{s.projects.find(p=>p.id===selected)!.stages.find(x=>x.id===stage.id)!.title=name;})} onRemove={destination=>removeStage(stage.id,destination)}/>)}</details>}
         {message&&<p role="status">{message}</p>}
       </div>}
     </div>
   </dialog>
 </PlanningShell>;
}
