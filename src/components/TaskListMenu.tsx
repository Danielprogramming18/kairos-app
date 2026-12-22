import {useRef,useState} from 'react';
import {BookOpen, BriefcaseBusiness, Check, ChevronLeft, Folder, Heart, House, Inbox, Layers, Lightbulb, List, Plus, ShoppingBag, X} from 'lucide-react';
import type {Task} from '../types';
import {usePlanning} from '../app/PlanningContext';
import {createEntityId} from '../domain/models';
import {LIST_COLORS, LIST_ICONS, taskListId} from '../utils/taskLists';
import type {TaskList} from '../domain/planning';
const icons={list:List,book:BookOpen,work:BriefcaseBusiness,home:House,idea:Lightbulb,shopping:ShoppingBag,heart:Heart};
export function TaskListMenu({tasks,scope,onSelect}:{tasks:Task[];scope:string;onSelect:(scope:string)=>void}) {
 const {state,ready,busy,error,change}=usePlanning();
 const lists=state.taskLists??[];
 const ref=useRef<HTMLDialogElement>(null);
 const [edit,setEdit]=useState<TaskList|null>(null);
 const [deleting,setDeleting]=useState(false);
 const [message,setMessage]=useState('');
 const count=(id:string)=>tasks.filter(t=>!t.completed&&!t.deletedAt&&t.status!=='archived'&&taskListId(t,lists)===id).length;
 const name=scope==='all'?'همهٔ کارها':scope==='inbox'?'صندوق ورودی':scope==='projects'?'کارهای پروژه‌ها':lists.find(l=>l.id===scope)?.title??'همهٔ کارها';
 const show=()=>{setEdit(null);setDeleting(false);setMessage('');ref.current?.showModal();};
 const select=(id:string)=>{onSelect(id);ref.current?.close();};
 const begin=(item?:TaskList)=>{setEdit(item??{id:createEntityId('list'),title:'',color:LIST_COLORS[0],icon:'list'});setDeleting(false);setMessage('');};
 return <><button type="button" className="vr-list-switch" onClick={show} aria-label={name+"، باز کردن فهرست‌های من"}><Layers size={19}/><span>{name}</span><ChevronLeft size={17}/></button>
 <dialog ref={ref} className="vr-picker vr-list-dialog" aria-label="فهرست‌های من" onClick={e=>{if(e.target===ref.current)ref.current.close();}}>
 <div><header><strong>{edit?'تنظیم فهرست':'فهرست‌های من'}</strong><button type="button" aria-label="بستن فهرست‌ها" onClick={()=>ref.current?.close()}><X size={20}/></button></header>
 {!edit?<><div className="vr-list-options">
 {[{id:'all',title:'همهٔ کارها',Icon:Layers},{id:'inbox',title:'صندوق ورودی',Icon:Inbox},{id:'projects',title:'کارهای پروژه‌ها',Icon:Folder}].map(({id,title,Icon})=><button type="button" key={id} aria-pressed={scope===id} onClick={()=>select(id)}><Icon size={20}/><span>{title}</span>{id!=='all'&&<small>{count(id)}</small>}{scope===id&&<Check size={16}/>}</button>)}
 </div><div className="vr-between"><h3>لیست‌های شخصی</h3><button type="button" className="vr-icon" disabled={!ready||busy||lists.length>=100} aria-label="ساخت فهرست جدید" onClick={()=>begin()}><Plus size={20}/></button></div>
 <div className="vr-list-options">{lists.map(l=>{const Icon=icons[l.icon as keyof typeof icons]??List;return <div className="vr-list-choice" key={l.id}><button type="button" aria-pressed={scope===l.id} onClick={()=>select(l.id)}><Icon style={{color:l.color}} size={20}/><span>{l.title}</span><small>{count(l.id)}</small>{scope===l.id&&<Check size={16}/>}</button><button type="button" aria-label={'ویرایش فهرست '+l.title} onClick={()=>begin(l)}>···</button></div>})}{!lists.length&&<p className="text-sm text-token-muted">با + فهرست دلخواهت را بساز.</p>}</div></>:
 <form className="vr-list-editor" onSubmit={async e=>{e.preventDefault();if(!edit.title.trim())return;const title=edit.title.trim();if(lists.some(l=>l.title===title&&l.id!==edit.id)){setMessage('فهرستی با این نام وجود دارد.');return;}const item={...edit,title};if(await change(d=>{const all=d.taskLists??[];d.taskLists=all.some(l=>l.id===item.id)?all.map(l=>l.id===item.id?item:l):[...all,item];}))select(item.id);}}>
 <label>نام فهرست<input autoFocus maxLength={80} required value={edit.title} placeholder="مثلاً یادگیری" onChange={e=>setEdit({...edit,title:e.target.value})}/></label>
 <div className="vr-palette" aria-label="رنگ فهرست">{LIST_COLORS.map(c=><button type="button" key={c} aria-label={'رنگ '+c} aria-pressed={edit.color===c} style={{background:c}} onClick={()=>setEdit({...edit,color:c})}>{edit.color===c&&<Check size={18}/>}</button>)}</div>
 <div className="vr-icon-choices">{LIST_ICONS.map(id=>{const Icon=icons[id];return <button key={id} type="button" aria-label={id} aria-pressed={edit.icon===id} onClick={()=>setEdit({...edit,icon:id})}><Icon size={20}/></button>})}</div>
 <button type="submit" className="vr-primary" disabled={busy||!edit.title.trim()}>ذخیرهٔ فهرست</button><button type="button" onClick={()=>setEdit(null)}>بازگشت</button>
 {lists.some(l=>l.id===edit.id)&&<>{deleting?<div className="vr-confirm-list"><p>فقط فهرست حذف می‌شود؛ کارهای آن در صندوق ورودی باقی می‌مانند.</p><button disabled={busy} type="button" onClick={async()=>{if(await change(d=>{d.taskLists=(d.taskLists??[]).filter(l=>l.id!==edit.id);}))select('inbox');}}>تأیید حذف فهرست</button><button type="button" onClick={()=>setDeleting(false)}>انصراف</button></div>:<button className="text-red-500" type="button" onClick={()=>setDeleting(true)}>حذف فهرست</button>}</>}
 </form>}{(message||error)&&<p role="alert">{message||error}</p>}</div></dialog></>;
}
