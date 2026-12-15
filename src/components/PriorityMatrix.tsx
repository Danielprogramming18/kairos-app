import { useState } from 'react';
import { Plus, Zap, CalendarDays, Users, Archive } from 'lucide-react';
import type { Task } from '../types';
import { getTodayKey, displayNumber } from '../utils/persianDate';

export const quadrants=[{title:'مهم و فوری',hint:'انجام بده',Icon:Zap},{title:'مهم و غیرفوری',hint:'زمان‌بندی کن',Icon:CalendarDays},{title:'فوری و غیرمهم',hint:'واگذار کن',Icon:Users},{title:'غیرمهم و غیرفوری',hint:'بازنگری کن',Icon:Archive}];
export function PriorityMatrix({tasks,onEdit,onAdd}:{tasks:Task[];onEdit:(task:Task)=>void;onAdd:(quadrant?:number)=>void}) {
  const [selected,setSelected]=useState<number|null>(null);
  const today=getTodayKey();
  const groups=quadrants;
  const buckets=groups.map(()=>[] as Task[]);
  for(const task of tasks.filter(t=>!t.completed&&!t.deletedAt&&t.status!=='archived')) {
    const urgent=!!task.targetDate && task.targetDate<=today;
    const important=task.priority>0 && task.priority<=3;
    buckets[task.planning?.quadrant ? task.planning.quadrant-1 : important?(urgent?0:1):(urgent?2:3)].push(task);
  }
  return <section className="valorost-priorities"><div className="vr-between"><h2>ماتریس اولویت‌ها</h2>
      <button className="vr-icon" aria-label="افزودن کار در ماتریس" onClick={()=>onAdd(selected===null ? undefined : selected+1)}><Plus size={19}/></button>
    </div>
    <div className="valorost-matrix">{groups.map(({title,hint,Icon},i)=><button key={title} aria-pressed={selected===i} className={`valorost-quadrant quadrant-${i}`} onClick={()=>setSelected(selected===i?null:i)}><Icon/><span>{title}<small>{hint}</small></span><strong>{displayNumber(buckets[i].length)}</strong></button>)}</div>
    {selected!==null&&<div className="valorost-glass valorost-matrix-list"><h3>{groups[selected].title}</h3>{buckets[selected].length?buckets[selected].map(task=><button key={task.id} onClick={()=>onEdit(task)}>{task.title}<span>ویرایش</span></button>):<p>کاری در این بخش نیست.</p>}</div>}
  </section>;
}
