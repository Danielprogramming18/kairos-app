import {WeeklyChart} from './ProgressGraphics';
import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Task, Habit, FocusSession } from '../types';
import { getWeekDays, getRollingLastNDays, addDays } from '../utils/persianDate';
import { computeWeeklyAnalyticsSummary } from '../utils/analyticsCalculator';

interface AnalyticsViewProps {
  tasks: Task[];
  habits: Habit[];
  focusSessions: FocusSession[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  tasks,
  habits,
  focusSessions,
}) => {
  const [rangeMode, setRangeMode] = useState<'current_week' | 'rolling_7'>('current_week');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const selectedDays =
    rangeMode === 'current_week' ? getWeekDays(0) : getRollingLastNDays(7);
  const {
    totalTasksCompleted,
    totalPossibleHabits,
    totalHabitsDone,
    habitSuccessRate,
    totalFocusMinutes,

    topStreak,
    topStreakHabit,
    bestAllTimeStreak,
    bestAllTimeStreakHabit,
    dailyBreakdown,
  } = computeWeeklyAnalyticsSummary(tasks, habits, focusSessions, selectedDays);



  const rangeLabel = selectedDays[0].dayNumber+' '+selectedDays[0].monthName+' تا '+selectedDays[6].dayNumber+' '+selectedDays[6].monthName;
  const best = dailyBreakdown.reduce((a,b)=>a.doneTasksCount>=b.doneTasksCount?a:b);
  const periodDays=selectedDays.filter(d=>!d.isFuture).length;
  const previousDays=rangeMode==='current_week'?getWeekDays(-1).slice(0,periodDays):getRollingLastNDays(7,addDays(new Date(),-7));
  const previous=computeWeeklyAnalyticsSummary(tasks, habits, focusSessions, previousDays);
  const delta=(current:number,prior:number)=>current===prior?'بدون تغییر':Math.abs(current-prior)+' '+(current>prior?'بیشتر':'کمتر');
  const habitRate = totalPossibleHabits ? habitSuccessRate+'%' : '—';
  const reportText = [
    'گزارش والو روست · '+rangeLabel,
    totalTasksCompleted+' کار انجام شد',
    totalFocusMinutes+' دقیقه تمرکز',
    totalPossibleHabits ? totalHabitsDone+' ثبت عادت از '+totalPossibleHabits+' فرصت' : 'عادتی برای این بازه ثبت نشده',
    best.doneTasksCount ? 'بیشترین کار انجام‌شده در '+best.weekdayFull+' با '+best.doneTasksCount+' کار' : '',
    topStreak ? 'زنجیرهٔ فعال '+topStreakHabit+' · '+topStreak+' روز' : '',
    bestAllTimeStreak ? 'رکورد کل '+bestAllTimeStreakHabit+' · '+bestAllTimeStreak+' روز' : ''
  ].filter(Boolean).join('\n');

  const handleCopyReport = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('امکان کپی خودکار در کلیپ‌بورد وجود ندارد.');
    }
  };

  return <div className="vr-analytics">
    <div className="vr-between">
      <div className="valorost-work-tabs">
        <button aria-pressed={rangeMode==='current_week'} onClick={()=>{setCopied(false);setCopyError(null);setRangeMode('current_week')}}>هفتهٔ جاری</button>
        <button aria-pressed={rangeMode==='rolling_7'} onClick={()=>{setCopied(false);setCopyError(null);setRangeMode('rolling_7')}}>7 روز اخیر</button>
      </div>
      <small>{rangeLabel}</small>
    </div>
    <WeeklyChart days={dailyBreakdown}/>
    <div className="vr-stats">
      <div><b>{totalTasksCompleted}</b>کار انجام‌شده</div>
      <div><b>{totalFocusMinutes}</b>دقیقه تمرکز</div>
      <div><b dir="ltr">{habitRate}</b>تحقق عادت‌ها</div>
    </div>
    <details className="vr-fold" key={rangeMode}>
      <summary>گزارش هفتگی</summary>
      <p className="whitespace-pre-line select-all">{reportText}</p>
      <button className="vr-more" onClick={handleCopyReport}>{copied?<Check size={16}/>:<Copy size={16}/>}{copied?'کپی شد':'کپی متن گزارش'}</button>
      {copyError && <p role="status">{copyError}</p>}
    </details>
    <section className="vr-setting-panel vr-comparison">
      <h3>مقایسه با بازهٔ قبل</h3>
      <p className="text-xs">با تعداد روز برابر از بازهٔ قبلی مقایسه شده است.</p>
      <div><span>کارهای انجام‌شده</span><strong>{delta(totalTasksCompleted,previous.totalTasksCompleted)}</strong></div>
      <div><span>دقیقه تمرکز</span><strong>{delta(Math.round(totalFocusMinutes),Math.round(previous.totalFocusMinutes))}</strong></div>
      <div><span>پایبندی به عادت‌ها</span><strong>{totalPossibleHabits&&previous.totalPossibleHabits?habitSuccessRate===previous.habitSuccessRate?'بدون تغییر':Math.abs(habitSuccessRate-previous.habitSuccessRate)+' واحد درصد '+(habitSuccessRate>previous.habitSuccessRate?'بیشتر':'کمتر'):'داده کافی نیست'}</strong></div>
    </section>
  </div>;
};
