import {WeeklyChart} from './ProgressGraphics';
import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Task, Habit, FocusSession } from '../types';
import { getWeekDays, getRollingLastNDays } from '../utils/persianDate';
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
  </div>;
};
