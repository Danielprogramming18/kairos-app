import type {Task} from '../types';
import type {RepeatFrequency,ReminderRule} from '../domain/reminders';
import {localDate,validDate} from '../domain/planning';
import {addDays,getPersianParts,getStartOfPersianYear,getJalaliMonthLength} from './persianDate';

/** A series schedules the next future occurrence; missed dates do not flood the inbox. */
export function nextRepeatDate(anchor:string,frequency:RepeatFrequency,after:string):string {
  const date=new Date(anchor+'T12:00:00'), end=new Date(after+'T12:00:00');
  if(!validDate(anchor)||!validDate(after)) throw Error('تاریخ تکرار معتبر نیست.');
  if(frequency==='monthly'){
    const a=getPersianParts(date), b=getPersianParts(end);
    const start=Math.max(1,(b.jYear-a.jYear)*12+b.jMonth-a.jMonth);
    for(let i=start;i<start+24;i++){
      const index=a.jMonth-1+i, year=a.jYear+Math.floor(index/12), month=index%12+1;
      if(a.jDay>getJalaliMonthLength(year,month))continue;
      const key=localDate(addDays(getStartOfPersianYear(year),Math.min(month-1,6)*31+Math.max(month-7,0)*30+a.jDay-1));
      if(key>after)return key;
    }
  }else{
    const step=frequency==='weekly'?7:1;
    let n=Math.max(step,Math.floor((+end-+date)/86400000/step)*step);
    while(localDate(addDays(date,n))<=after)n+=step;
    return localDate(addDays(date,n));
  }
  throw Error('نوبت بعدی پیدا نشد.');
}
export function delayReminder(now:number,minutes:number):ReminderRule {
  const date=new Date(Math.ceil((now+minutes*60000)/60000)*60000);
  return {mode:'custom',date:localDate(date),time:String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0')};
}
export function nextRepeatedTask(task:Task, today:string, id:string):Task {
  const repeat=task.planning?.repeat;
  if(!repeat||task.projectId)throw Error('این کار تکرارشونده نیست.');
  const next=nextRepeatDate(task.targetDate,repeat,task.targetDate>today?task.targetDate:today);
  const delta=Math.round((+new Date(next+'T12:00:00')-+new Date(task.targetDate+'T12:00:00'))/86400000);
  const due=task.dueAt?new Date(task.dueAt):null;
  if(due)due.setDate(due.getDate()+delta);
  const rule=task.planning?.reminder;
  const reminder=rule?.mode==='custom'?{...rule,date:localDate(addDays(new Date(rule.date+'T12:00:00'),delta))}:rule;
  return {id,title:task.title,description:task.description,priority:task.priority,duration:task.duration,
    targetDate:next,completed:false,status:'todo',category:task.category,tags:task.tags,projectId:null,
    reminderTime:task.reminderTime,reminded:false,dueAt:due?.toISOString()??null,
    subtasks:task.subtasks?.map(s=>({...s,completed:false})),
    planning:{repeat,reminder,quadrant:task.planning?.quadrant,listId:task.planning?.listId}};
}
