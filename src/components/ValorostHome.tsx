import { CalendarDays, ChevronLeft, Layers, Leaf, LayoutGrid, Play, Pause } from 'lucide-react';
import type { NavTabId, Task } from '../types';
import { formatPersianDateFull, getTodayKey, toPersianNum } from '../utils/persianDate';
import { formatTimerClockLatin } from '../utils/pomodoroEngine';
import type { GlobalPomodoroController } from '../app/useGlobalPomodoro';

export function ValorostHome({tasks,onNavigate,controller}:{tasks:Task[];onNavigate:(tab:NavTabId)=>void;controller:GlobalPomodoroController}) {
  const today=getTodayKey();
  const scheduled=tasks.filter(t=>!t.deletedAt && t.status!=='archived' && (t.targetDate===today || (!t.completed && t.targetDate<today)));
  const done=scheduled.filter(t=>t.completed).length;
  const percent=scheduled.length?Math.round(done/scheduled.length*100):0;
  return <section className="valorost-home" aria-label="خلاصه امروز">
    <div className="valorost-greeting"><p>{formatPersianDateFull(new Date())}</p><h2>امروز، یک قدم جلوتر.</h2><span className="valorost-swoosh" /></div>
    <div className="valorost-home-cards">
      <button className="valorost-glass valorost-progress" onClick={()=>onNavigate('workspace')}>
        <ChevronLeft size={24}/><div className="valorost-progress-copy"><h3>پیشرفت امروز</h3><p>{scheduled.length?`${toPersianNum(done)} از ${toPersianNum(scheduled.length)} کار انجام شده`:'اولین قدم امروزت را ثبت کن'}</p></div>
        <span className="valorost-progress-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" className="valorost-ring-track"/><circle cx="50" cy="50" r="41" className="valorost-ring-value" strokeDasharray="257.61" strokeDashoffset={257.61*(1-percent/100)}/></svg><strong>{toPersianNum(percent)}٪</strong></span>
      </button>
      <div className="valorost-glass valorost-focus-entry">
        <button className="valorost-clock-pill" dir="ltr" onClick={()=>onNavigate('pomodoro')} aria-label="باز کردن تایمر">{formatTimerClockLatin(controller.timeLeft)}</button>
        <button className="valorost-focus-copy" onClick={()=>onNavigate('pomodoro')}><h3>جلسه تمرکز</h3><p>{controller.timerState.isRunning?'زمانی برای کار مهم تو':'برای کار عمیق آماده‌ای؟'}</p></button>
        <button className="valorost-play" onClick={controller.handleTogglePlay} aria-label={controller.timerState.isRunning?'توقف موقت تمرکز':'شروع تمرکز'}>{controller.timerState.isRunning?<Pause/>:<Play fill="currentColor"/>}</button>
      </div>
    </div>
    <h3 className="valorost-quick-heading">دسترسی سریع</h3>
    <div className="valorost-quick">
      {([{id:'calendar',label:'تقویم',Icon:CalendarDays},{id:'workspace',label:'اولویت‌ها',Icon:LayoutGrid},{id:'projects',label:'پروژه‌ها',Icon:Layers},{id:'habits',label:'عادت‌ها',Icon:Leaf}] as const).map(({id,label,Icon})=><button className="valorost-glass" key={id} onClick={()=>{onNavigate(id);if(id==='workspace')location.hash='/tasks?view=priorities';}}><Icon/><span>{label}</span></button>)}
    </div>
  </section>;
}
