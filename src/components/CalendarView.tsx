import {FreeTime} from './FreeTime';
import {eventOccursOn} from '../domain/reminders';
import { HabitIcon } from './HabitIcon';
import React, { useState, useMemo } from 'react';
import {
  ChevronsLeft, ChevronsRight, ChevronRight,
  ChevronLeft,
  ArrowUpLeft,
  Play,
} from 'lucide-react';
import { Task, Habit, NavTabId } from '../types';
import {usePlanning} from '../app/PlanningContext';
import {scheduleCountByDate} from '../utils/scheduleView';
import {ScheduleBoard} from './ScheduleBoard';
import {
  getFullPersianYearCalendar,
  getPersianParts, parseDateKey,
  displayNumber,
  getTodayKey, getDateKey, addDays, getWeekDays,
  formatDateKeyToPersian,
} from '../utils/persianDate';

interface CalendarViewProps {
  tasks: Task[];
  habits: Habit[];
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  onToggleTask: (taskId: string) => void;
  onEnterDayInTab: (dateKey: string, tab: NavTabId) => void;
  onStartFocusOnTask?: (taskId: string, taskTitle: string, duration: number) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  tasks,
  habits,
  selectedDateKey,
  onSelectDateKey,
  onToggleTask,
  onEnterDayInTab,
  onStartFocusOnTask,
}) => {
  const {state:planning}=usePlanning();
  const dayKey = getTodayKey();
  const today = useMemo(() => parseDateKey(dayKey), [dayKey]);
  const events = planning.events ?? [];
  const dayEvents = events.filter(event => eventOccursOn(event,selectedDateKey));


  const selected = getPersianParts(parseDateKey(selectedDateKey));
  const selectedJYear=selected.jYear;
  const selectedMonth=selected.jMonth;
  const [viewMode, setViewMode] = useState<'single_month' | 'full_year' | 'week' | 'day'>('single_month');

  // Generate 12-month Jalali calendar for selectedJYear
  const yearMonths = useMemo(
    () => getFullPersianYearCalendar(selectedJYear, today),
    [selectedJYear, today]
  );
  const plannedCounts=useMemo(()=>scheduleCountByDate(planning.allocations,tasks,yearMonths.flatMap(m=>m.days.map(d=>d.key))),[planning.allocations,tasks,yearMonths]);

  // Map tasks by targetDate
  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {};
    tasks.forEach((t) => {
      if (!t.targetDate || t.deletedAt || t.status==='archived') return;
      if (!map[t.targetDate]) map[t.targetDate] = [];
      map[t.targetDate].push(t);
    });
    return map;
  }, [tasks]);


  const activeMonthData =
    yearMonths.find((m) => m.jMonth === selectedMonth) || yearMonths[0];

  const selectedDayTasks = [...(tasksByDate[selectedDateKey] || [])].sort(
    (a, b) => (a.priority || 99) - (b.priority || 99)
  );
  const selectedDayHabitsDone = habits.filter((h) => h.completedDates[selectedDateKey]);

  const handleJumpToToday = () => {
    const todayKey = getTodayKey();
    setViewMode('single_month');
    onSelectDateKey(todayKey);
  };


  const move = (offset: number) => {
    const index = selectedMonth-1+offset;
    const year = selectedJYear + Math.floor(index/12);
    const months = year===selectedJYear ? yearMonths : getFullPersianYearCalendar(year);
    const m = months[((index%12)+12)%12];
    onSelectDateKey(m.days[Math.min(selected.jDay,m.days.length)-1].key);
  };
  const week=getWeekDays(0,parseDateKey(selectedDateKey));
  const shiftWeek=(days:number)=>onSelectDateKey(getDateKey(addDays(parseDateKey(selectedDateKey),days)));
  return <div className="vr-calendar">
    <div className="vr-between">
      <div className="vr-year">
        <button aria-label="سال قبل" onClick={()=>move(-12)}><ChevronsRight size={17}/></button>
        <strong>{selectedJYear}</strong>
        <button aria-label="سال بعد" onClick={()=>move(12)}><ChevronsLeft size={17}/></button>
      </div>
      <button className="vr-more" onClick={handleJumpToToday}>امروز</button>
      <div className="valorost-work-tabs">
        <button aria-pressed={viewMode==='day'} onClick={()=>setViewMode('day')}>روز</button>
        <button aria-pressed={viewMode==='week'} onClick={()=>setViewMode('week')}>هفته</button>
        <button aria-pressed={viewMode==='single_month'} onClick={()=>setViewMode('single_month')}>ماه</button>
        <button aria-pressed={viewMode==='full_year'} onClick={()=>setViewMode('full_year')}>سال</button>
      </div>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-7 xl:col-span-8">
        {viewMode==='week'||viewMode==='day'?<div className="vr-month">
          <div className="vr-between"><button aria-label="قبل" onClick={()=>shiftWeek(viewMode==='week'?-7:-1)}><ChevronRight size={18}/></button><strong>{selected.jDay} {selected.monthName}</strong><button aria-label="بعد" onClick={()=>shiftWeek(viewMode==='week'?7:1)}><ChevronLeft size={18}/></button></div>
          {viewMode==='week'?<div className="vr-week-strip">{week.map(d=><button key={d.key} aria-pressed={d.key===selectedDateKey} onClick={()=>onSelectDateKey(d.key)}><small>{d.weekdayFull.slice(0,1)}</small><b>{d.dayNumber}</b>{(tasksByDate[d.key]?.length||events.some(e=>eventOccursOn(e,d.key)))?<i/>:<i className="invisible"/>}</button>)}</div>:<p className="text-sm text-token-secondary">{formatDateKeyToPersian(selectedDateKey)}</p>}
        </div>:viewMode==='single_month' ? (<div className="vr-month">
          <div className="vr-between">
            <button aria-label="ماه قبل" onClick={()=>move(-1)}><ChevronRight size={18}/></button>
            <strong>{activeMonthData.monthName}</strong>
            <button aria-label="ماه بعد" onClick={()=>move(1)}><ChevronLeft size={18}/></button>
          </div>
          <div className="vr-days">
            {['ش','ی','د','س','چ','پ','ج'].map(d=><span key={d}>{d}</span>)}
            {activeMonthData.days.map(day=>{
              const items=tasksByDate[day.key]||[];
              const pending=items.some(t=>!t.completed);
              return <button key={day.key} data-testid={'calendar-day-'+day.key}
                style={day.jDay===1 ? {gridColumnStart:day.weekdayIndex+1} : undefined}
                onClick={()=>onSelectDateKey(day.key)} aria-pressed={day.key===selectedDateKey}
                aria-label={day.weekdayFull+' '+day.jDay+'، '+items.length+' کار'}
                aria-current={day.isToday?'date':undefined}>
                {day.jDay}
                {(events.some(event => eventOccursOn(event,day.key)) || items.length>0 || plannedCounts[day.key]>0) && <i className={pending?'pending':''}/>}
              </button>
            })}
          </div>
        </div>
          ) : (
            /* 12-Month Full Year Overview */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {yearMonths.map((month) => (
                <div
                  key={month.jMonth}
                  className="bg-surface-1 p-4 rounded-2xl border border-token-subtle shadow-2xs space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-token-subtle pb-2">
                    <button
                      type="button"
                      onClick={() => {
                        move(month.jMonth-selectedMonth);
                        setViewMode('single_month');
                      }}
                      className="text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      {month.monthName}
                    </button>
                    <span className="text-[10px] text-token-muted tabular-nums">
                      {displayNumber(month.days.length)} روز
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-token-muted font-bold">
                    {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((d, i) => (
                      <span key={i} className={i === 6 ? 'text-red-500' : ''}>
                        {d}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: month.startWeekdayOffset }).map((_, idx) => (
                      <div key={idx} className="h-7" />
                    ))}
                    {month.days.map((day) => {
                      const hasTasks = events.some(event => eventOccursOn(event,day.key)) || (tasksByDate[day.key]?.length || 0) > 0 || !!plannedCounts[day.key];
                      const isSelected = day.key === selectedDateKey;
                      return (
                        <button
                          key={day.key}
                          type="button"
                          onClick={() => {
                            onSelectDateKey(day.key);
                            setViewMode('single_month');
                          }}
                          className={`h-7 rounded-lg text-[11px] font-bold flex items-center justify-center relative transition cursor-pointer tabular-nums ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : day.isToday
                              ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 ring-1 ring-indigo-500'
                              : hasTasks
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'hover:bg-surface-2 text-token-primary'
                          }`}
                        >
                          {displayNumber(day.jDay)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      <div className="vr-month lg:col-span-5 xl:col-span-4" key={selectedDateKey}>
        <div className="vr-between"><h3>{selected.jDay} {selected.monthName}</h3>
          <small>{selectedDayTasks.length} کار</small>
        </div>
        {dayEvents.map(event => <div className="vr-check" key={event.id}><strong>{event.title}</strong><time>{event.time}</time></div>)}
        {selectedDayTasks.slice(0,3).map(task=><div className="vr-check" key={task.id}>
          <input type="checkbox" checked={task.completed} onChange={()=>onToggleTask(task.id)} aria-label={'انجام '+task.title}/>
          <span>{task.title}</span>
          {!task.completed && onStartFocusOnTask && <button className="vr-icon" aria-label={'تمرکز روی '+task.title} onClick={()=>onStartFocusOnTask(task.id,task.title,task.duration)}><Play size={16}/></button>}
        </div>)}
        {!selectedDayTasks.length && <p className="text-sm text-token-secondary">برای این روز کاری ثبت نشده.</p>}
        <details className="vr-fold">
          <summary>بیشتر {selectedDayTasks.length>3 && ' · '+(selectedDayTasks.length-3)+' کار دیگر'}</summary>
          <p>{formatDateKeyToPersian(selectedDateKey)}</p>
          {selectedDayTasks.slice(3).map(task=><div className="vr-check" key={task.id}>
            <input type="checkbox" checked={task.completed} onChange={()=>onToggleTask(task.id)} aria-label={'انجام '+task.title}/>
            <span>{task.title}</span>
            {!task.completed && onStartFocusOnTask && <button className="vr-icon" aria-label={'تمرکز روی '+task.title} onClick={()=>onStartFocusOnTask(task.id,task.title,task.duration)}><Play size={16}/></button>}
          </div>)}
          <button className="vr-more" data-testid="calendar-open-in-workspace-btn" onClick={()=>onEnterDayInTab(selectedDateKey,'workspace')}>باز کردن در کارها <ArrowUpLeft size={15}/></button>
          {!!plannedCounts[selectedDateKey] && <ScheduleBoard tasks={tasks} date={selectedDateKey} title="برنامهٔ روز"/>}
          <FreeTime date={selectedDateKey} tasks={tasks}/>
          {selectedDayHabitsDone.map(h=><div key={h.id} className="vr-check"><HabitIcon value={h.emoji}/>{h.title}</div>)}
        </details>
      </div>
    </div>
  </div>;
};
