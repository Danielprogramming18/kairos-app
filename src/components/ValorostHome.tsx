import {tasksForToday} from '../utils/dayTasks';
import { Circle, ChevronLeft, LayoutGrid, Play, Pause } from 'lucide-react';
import {FEATURE_ICONS} from './featureIcons';
import type { NavTabId, Task } from '../types';
import { formatPersianDateFull, getTodayKey, displayNumber } from '../utils/persianDate';
import { formatTimerClockLatin } from '../utils/pomodoroEngine';
import type { GlobalPomodoroController } from '../app/useGlobalPomodoro';

export function ValorostHome({tasks,onNavigate,controller,onToggle,onFocus}:{onToggle:(id:string)=>void;onFocus:(id:string,title:string,duration:number)=>void;tasks:Task[];onNavigate:(tab:NavTabId)=>void;controller:GlobalPomodoroController}) {
  const today=getTodayKey();
  const scheduled=tasksForToday(tasks,today);
  const next=scheduled.filter(t=>!t.completed).sort((a,b)=>a.priority-b.priority||a.targetDate.localeCompare(b.targetDate))[0];
  const done=scheduled.filter(t=>t.completed).length;
  const percent=scheduled.length?(done===scheduled.length?100:Math.min(99,Math.round(done/scheduled.length*100))):0;
  return <section className="valorost-home" aria-label="خلاصه امروز">
    <div className="valorost-greeting"><p>{formatPersianDateFull(new Date())}</p></div>
    {next&&<div className="vr-next">
      <button aria-label="تکمیل کار بعدی" onClick={()=>onToggle(next.id)}><Circle size={20}/></button>
      <span>{next.title}</span>
      <button onClick={()=>onFocus(next.id,next.title,next.duration)}>تمرکز</button>
    </div>}
    <div className="valorost-home-cards">
      <button className="valorost-glass valorost-progress" onClick={()=>onNavigate('workspace')}>
        <ChevronLeft size={24}/><div className="valorost-progress-copy"><h3>پیشرفت امروز</h3><p>{scheduled.length?`${displayNumber(done)} از ${displayNumber(scheduled.length)} کار انجام شده`:'اولین قدم امروزت را ثبت کن'}</p></div>
        <span className="valorost-progress-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" className="valorost-ring-track"/><circle cx="50" cy="50" r="41" className="valorost-ring-value" strokeDasharray="257.61" strokeDashoffset={257.61*(1-percent/100)}/></svg><strong>{displayNumber(percent)}٪</strong></span>
      </button>
      <div className="valorost-glass valorost-focus-entry">
        <button className="valorost-clock-pill" dir="ltr" onClick={()=>onNavigate('pomodoro')} aria-label={formatTimerClockLatin(controller.timeLeft)+"، باز کردن تایمر"}>{formatTimerClockLatin(controller.timeLeft)}</button>
        <button className="valorost-focus-copy" onClick={()=>onNavigate('pomodoro')}><h3>جلسه تمرکز</h3></button>
        <button className="valorost-play" onClick={controller.handleTogglePlay} aria-label={controller.timerState.isRunning?'توقف موقت تمرکز':'شروع تمرکز'}>{controller.timerState.isRunning?<Pause/>:<Play fill="currentColor"/>}</button>
      </div>
    </div>
    <h3 className="valorost-quick-heading">دسترسی سریع</h3>
    <div className="valorost-quick">
      {([{id:'calendar',label:'تقویم',Icon:FEATURE_ICONS.calendar},{id:'workspace',label:'اولویت‌ها',Icon:LayoutGrid},{id:'projects',label:'پروژه‌ها',Icon:FEATURE_ICONS.projects},{id:'habits',label:'عادت‌ها',Icon:FEATURE_ICONS.habits}] as const).map(({id,label,Icon})=><button className="valorost-glass" key={id} onClick={()=>{onNavigate(id);if(id==='workspace')location.hash='/tasks?view=priorities';}}><Icon/><span>{label}</span></button>)}
    </div>
  </section>;
}
