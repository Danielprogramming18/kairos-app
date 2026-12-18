import React,{useEffect,useRef,useState} from 'react';
import {Check, Copy, Pencil, Pin, Trash2, X, ArrowUpRight, ChevronDown} from 'lucide-react';
import type {UsefulInfoItem, UsefulInfoCategory, Idea, IdeaCategory, Task} from '../types';
import {displayTimestamp} from '../utils/persianDate';

interface UsefulInfoViewProps {
  onSwitch: (tab:'ideas'|'useful_info')=>void;
  addRef?: React.Ref<()=>void>;
  items: UsefulInfoItem[];
  onAddItem: (data: Omit<UsefulInfoItem, 'id' | 'createdAt'>) => Promise<boolean> | boolean | void;
  onUpdateItem: (id: string, data: Partial<UsefulInfoItem>) => Promise<boolean> | boolean | void;
  onDeleteItem: (id: string) => void;
  // Unified Ideas tab support
  ideas?: Idea[];
  tasks?: Task[];
  onAddIdea?: (idea: Omit<Idea, 'id' | 'createdAt'>) => Promise<boolean> | boolean | void;
  onUpdateIdea?: (id: string, data: Partial<Idea>) => Promise<boolean> | boolean | void;
  onConvertIdeaToTask?: (ideaId: string) => void;
  onDeleteIdea?: (ideaId: string) => void;
  initialSubTab?: 'notes' | 'ideas';
}

function isSafeExternalUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    return (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

const notes={work:'کاری و چک‌لیست',links:'لینک و مرجع',code:'کد و دستورالعمل',personal:'شخصی و ضروری'};
const ideas={project:'پروژه و کدنویسی',learning:'آموزش و مهارت',business:'کسب‌وکار و محتوا',personal:'شخصی و روزمره'};
type Draft={title:string;content:string;category:string;pinned:boolean};
type Entry=Draft & {id:string;date:string;revision?:number};
type Sheet={mode:'new'|'edit'|'read';draft:Draft;item?:Entry};

function readDraft(key:string,initial:Draft):Draft {
  try {
    const data=JSON.parse(sessionStorage.getItem(key)??'null');
    if(data&&typeof data.title==='string'&&typeof (data.content??data.note)==='string'){
      return {title:data.title,content:data.content??data.note,category:data.category||initial.category,pinned:!!data.pinned};
    }
  } catch { /* Session storage may be disabled. */ }
  return initial;
}

export function UsefulInfoView(props:UsefulInfoViewProps) {
  const idea=props.initialSubTab==='ideas';
  const label=idea?'ایده':'یادداشت';
  const categories:Record<string,string>=idea?ideas:notes;
  const draftKey=idea?'kairos_idea_draft_v1':'kairos_note_draft_v1';
  const [filter,setFilter]=useState('all');
  const [limit,setLimit]=useState(50);
  const [sheet,setSheet]=useState<Sheet|null>(null);
  const [saving,setSaving]=useState(false);
  const [feedback,setFeedback]=useState('');
  const panel=useRef<HTMLDialogElement>(null);
  const titleField=useRef<HTMLInputElement>(null);
  const entries:Entry[]=(idea?(props.ideas??[]):props.items).map(item=>({
    id:item.id,title:item.title,content:'content' in item?item.content:item.note??'',
    pinned:!!item.pinned,category:item.category,date:item.updatedAt||item.createdAtIso||item.createdAt,revision:item.revision,
  }));
  const shown=entries.filter(item=>filter==='all'||(filter==='pinned'?item.pinned:item.category===filter))
    .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
  const open=(next:Sheet)=>{setFeedback('');setSheet(next);};
  React.useImperativeHandle(props.addRef,()=>()=> {
    const initial={title:'',content:'',category:filter in categories?filter:idea?'project':'work',pinned:filter==='pinned'};
    open({mode:'new',draft:readDraft(draftKey,initial)});
  });
  const mode=sheet?.mode;
  useEffect(()=>{
    if(!mode)return;
    const dialog=panel.current!;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    if(mode!=='read')titleField.current?.focus();
  },[mode]);
  const close=()=>{panel.current?.close();setSheet(null);};
  const dismiss=()=>{
    if(saving)return;
    if(sheet?.mode==='edit'&&sheet.item){
      const {draft,item}=sheet;
      if((Object.keys(draft) as (keyof Draft)[]).some(k=>draft[k]!==item[k])&&!window.confirm('تغییرات ذخیره نشده کنار گذاشته شود؟'))return;
      open({mode:'read',draft:item,item});
    }else close();
  };
  const update=(patch:Partial<Draft>)=>{
    if(!sheet)return;
    const draft={...sheet.draft,...patch};
    setSheet({...sheet,draft});
    if(sheet.mode==='new'){
      try{sessionStorage.setItem(draftKey,JSON.stringify(draft));}catch{setFeedback('ذخیرهٔ پیش‌نویس در این مرورگر ممکن نیست.');}
    }
  };
  async function save(e:React.FormEvent){
    e.preventDefault();
    if(!sheet||saving)return;
    const {item,draft}=sheet;
    const title=draft.title.trim(),content=draft.content.trim();
    if(!title||(!idea&&!content))return;
    if(item&&(!entries.some(t=>t.id===item.id&&t.revision===item.revision))){
      setFeedback('این نوشته تغییر کرده. دوباره بازش کن.');return;
    }
    setSaving(true);
    try {
      const noteData={title,content,pinned:draft.pinned,category:draft.category as UsefulInfoCategory};
      const ideaData={title,note:content||undefined,pinned:draft.pinned,category:draft.category as IdeaCategory};
      const ok=idea?(item?await props.onUpdateIdea!(item.id,ideaData):await props.onAddIdea!(ideaData))
        :(item?await props.onUpdateItem(item.id,noteData):await props.onAddItem(noteData));
      if(ok===false){setFeedback('ذخیره انجام نشد. دوباره تلاش کن.');return;}
      if(!item)try{sessionStorage.removeItem(draftKey);}catch{}
      if(filter!=='all'&&filter!==draft.category&&!(filter==='pinned'&&draft.pinned))setFilter('all');
      close();
    } finally {setSaving(false);}
  }
  const item=sheet?.item;
  const linked=item&&idea&&props.tasks?.some(t=>t.sourceId===item.id&&!t.deletedAt);
  return <section className="vr-notebook">
    <div className="vr-text-tabs">
      <button aria-pressed={!idea} onClick={()=>!idea||props.onSwitch('useful_info')}>یادداشت‌ها</button>
      <button aria-pressed={idea} onClick={()=>idea||props.onSwitch('ideas')}>ایده‌ها</button>
    </div>
    <div className="vr-filter-line">
      <label className="vr-filter-select"><select aria-label={'فیلتر '+label+'‌ها'} value={filter} onChange={e=>{setFilter(e.target.value);setLimit(50);}}>
        <option value="all">همه</option><option value="pinned">سنجاق‌شده‌ها</option>
        {Object.entries(categories).map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select><ChevronDown size={16}/></label>
      <span>{shown.length} {label}</span>
    </div>
    {shown.slice(0,limit).map(entry=><button type="button" className="vr-entry" key={entry.id} onClick={()=>open({mode:'read',draft:entry,item:entry})}>
      <strong dir="auto">{entry.title}</strong>
      {entry.pinned&&<Pin size={16} aria-label="سنجاق‌شده"/>}
      <span dir="auto">{entry.content||categories[entry.category]}</span>
    </button>)}
    {shown.length>limit&&<button className="vr-more" onClick={()=>setLimit(n=>n+50)}>نمایش بیشتر</button>}
    {!shown.length&&<p className="vr-project-empty">{entries.length?'چیزی با این فیلتر پیدا نشد.':'برای نوشتن '+label+' از + استفاده کن.'}</p>}
    <dialog ref={panel} dir="rtl" className="vr-picker vr-entry-dialog" aria-label={label}
      onCancel={e=>{e.preventDefault();dismiss();}} onClick={e=>{if(e.target===e.currentTarget)dismiss();}}>
      {sheet&&<div>
        <header><strong>{mode==='read'?item?.title:mode==='new'?label+' جدید':'ویرایش '+label}</strong>
          <button type="button" aria-label="بستن" onClick={dismiss} disabled={saving}><X size={20}/></button>
        </header>
        {mode==='read'&&item?<article>
          <small>{categories[item.category]} · {displayTimestamp(item.date)}</small>
          <p dir="auto">{item.content.split(/((?:https?:\/\/|mailto:)[^\s<>]+)/gi).map((part,i)=>i%2===1&&isSafeExternalUrl(part)
            ?<a href={part} target="_blank" rel="noopener noreferrer" key={i}>{part}</a>:part)}</p>
          <div className="vr-entry-tools">
            <button onClick={()=>open({...sheet,mode:'edit'})}><Pencil size={17}/>ویرایش</button>
            <button aria-pressed={item.pinned} disabled={saving} onClick={async()=>{
              setSaving(true);
              try{
                const change={pinned:!item.pinned};
                const ok=idea?await props.onUpdateIdea!(item.id,change):await props.onUpdateItem(item.id,change);
                if(ok!==false)close();else setFeedback('سنجاق تغییر نکرد.');
              }finally{setSaving(false);}
            }}><Pin size={17}/>{item.pinned?'برداشتن سنجاق':'سنجاق'}</button>
            <button onClick={async()=>{try{await navigator.clipboard.writeText(item.content||item.title);setFeedback('کپی شد.');}catch{setFeedback('متن را انتخاب و کپی کن.');}}}><Copy size={17}/>کپی</button>
            {idea&&<button disabled={linked} onClick={()=>{close();props.onConvertIdeaToTask!(item.id);}}><ArrowUpRight size={17}/>{linked?'به کار تبدیل شده':'تبدیل به کار'}</button>}
            <button className="vr-danger" onClick={()=>{close();if(idea)props.onDeleteIdea!(item.id);else props.onDeleteItem(item.id);}}><Trash2 size={17}/>حذف</button>
          </div>
        </article>:<form onSubmit={save}>
          <label>عنوان {label}<input ref={titleField} value={sheet.draft.title} required onChange={e=>update({title:e.target.value})}/></label>
          <label>متن {label}<textarea dir="auto" rows={6} required={!idea} value={sheet.draft.content} onChange={e=>update({content:e.target.value})}/></label>
          <label>دسته‌بندی<select aria-label="دسته‌بندی" value={sheet.draft.category} onChange={e=>update({category:e.target.value})}>
            {Object.entries(categories).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>
          <label className="vr-pin-toggle"><input type="checkbox" checked={sheet.draft.pinned} onChange={e=>update({pinned:e.target.checked})}/>سنجاق به بالای فهرست</label>
          <button type="submit" disabled={saving||!sheet.draft.title.trim()||(!idea&&!sheet.draft.content.trim())}><Check size={18}/>{mode==='new'?'ثبت '+label:'ذخیرهٔ تغییرات'}</button>
        </form>}
        {feedback&&<p role="status">{feedback}</p>}
      </div>}
    </dialog>
  </section>;
}
