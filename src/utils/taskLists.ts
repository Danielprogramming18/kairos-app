import type {Task} from '../types';
import {QUADRANT_COLORS} from './taskQuadrants';
import type {TaskList} from '../domain/planning';
export const LIST_COLORS=['#8b6bd3','#298276','#c77938','#4478c7','#c75a72','#75757e'];
export const LIST_ICONS=['list','book','work','home','idea','shopping','heart'] as const;
export type ListScope='all'|'inbox'|'projects'|string;
export function taskListId(task:Task,lists:TaskList[]):string {
 if(task.projectId)return 'projects';
 return lists.some(l=>l.id===task.planning?.listId)?task.planning!.listId!:'inbox';
}
export function taskMatchesList(task:Task,scope:ListScope,lists:TaskList[]) {
 return scope==='all'||taskListId(task,lists)===scope;
}
export function groupTasks(tasks:Task[],today:string,tomorrow:string) {
 const groups=[{id:'overdue',title:'عقب‌افتاده',tasks:[] as Task[]},{id:'today',title:'امروز',tasks:[] as Task[]},{id:'tomorrow',title:'فردا',tasks:[] as Task[]},{id:'upcoming',title:'پیش رو',tasks:[] as Task[]},{id:'undated',title:'بدون تاریخ',tasks:[] as Task[]},{id:'completed',title:'انجام‌شده',tasks:[] as Task[]}];
 for(const t of tasks)groups[t.completed?5:!t.targetDate?4:t.targetDate<today?0:t.targetDate===today?1:t.targetDate===tomorrow?2:3].tasks.push(t);
 return groups.filter(g=>g.tasks.length);
}
export function priorityColor(priority:number,quadrant?:number) {
 if(quadrant&&quadrant>=1&&quadrant<=4)return QUADRANT_COLORS[quadrant-1];
 const p=priority;
 return p===1?'#e26c76':p===2?'#d8a52d':p===3?'#6798e5':'#96969e';
}
