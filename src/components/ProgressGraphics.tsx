import {useId, useState} from 'react';
import {Check} from 'lucide-react';
import type {DailyAnalyticsPoint} from '../utils/analyticsCalculator';
import type {Task} from '../types';
import type {Project} from '../domain/planning';
import {taskProgress} from '../utils/projectStages';

// Each contour follows the same summit and shifts gently toward the foothills.
const contours = Array.from({length: 34}, (_, layer) => {
  const offset = layer / 33;
  return Array.from({length: 101}, (_, i) => {
    const x = i * 4;
    const ridge = 175 - 0.41 * x + Math.abs(x - 338) * 0.055 + Math.max(0, x - 338) * 1.15;
    const y = ridge * (1 - 0.56 * offset) + offset * 177 +
      Math.sin(x / 18 + offset * 5) * 6 + Math.cos(x / 9 - offset * 7) * 2.4 +
      Math.sin(x / 36 - offset * 4) * 7;
    return (i ? 'L' : 'M') + x + ' ' + y.toFixed(1);
  }).join(' ');
});
function point(fraction: number) {
  return [60 + 278 * fraction, 190 - 157 * fraction + 10 * Math.sin(fraction * Math.PI) + 4 * Math.sin(6 * Math.PI * fraction)];
}
const trail = Array.from({length:101}, (_, i) => point(i / 100).join(',')).join(' ');

export function ProjectPath({project, tasks, onStage, stageFilter}: {
  project?: Project; tasks: Task[]; onStage: (id:string) => void; stageFilter:string;
}) {
  const id = useId();
  const {completed, total, percent} = taskProgress(tasks);
  const fraction = total ? completed / total : 0;
  const [x,y] = point(fraction);
  const next = project && tasks.find(t => t.id === project.nextTaskId && !t.completed && !t.deletedAt && t.status !== 'archived');
  return <section className="vr-journey" aria-label="مسیر پروژه">
    <h3>{project?.title ?? 'مسیر پروژه‌ها'}</h3>
    <div className="vr-terrain">
      <div className="vr-elevation">
        <span>{project ? 'پیشرفت پروژه' : 'پیشرفت کل'}</span>
        <strong dir="ltr">{percent === null ? '—' : percent + '%'}</strong>
        <progress value={completed} max={total || 1} aria-label="پیشرفت پروژه" />
        <span>{total ? completed + ' از ' + total + ' کار' : 'هنوز کاری ثبت نشده'}</span>
      </div>
      <svg viewBox="0 0 400 225" aria-hidden="true">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".24"/>
            <stop offset="1" stopColor="currentColor" stopOpacity="0"/>
          </linearGradient>
          <clipPath id={id+'-clip'}><rect width={x} height="225"/></clipPath>
        </defs>
        <path d={contours[0]+' L400 225 H0 Z'} fill={'url(#'+id+')'}/>
        {contours.map((line,i) => <path key={i} d={line} fill="none" stroke="currentColor"
          strokeOpacity={(i % 5 === 0 ? .65 : .26) * (1 - i / 35)} strokeWidth={i % 5 === 0 ? 1.15 : .7}/>)}
        <path d="M338 34V2" stroke="var(--text-secondary)" strokeWidth="2"/>
        <path d="M339 2l23 8-23 8Z" fill="#efb741"/>
        <polyline points={trail} stroke="var(--text-secondary)" strokeDasharray="4 4" fill="none"/>
        <polyline points={trail} className="vr-lit" strokeWidth="3" fill="none" clipPath={'url(#'+id+'-clip)'}/>
        {[.2,.4,.6,.8,1].map(step => {
          const [cx,cy] = point(step);
          if (Math.abs(cx-x) < 19 && fraction < 1) return null;
          return <g key={step} transform={`translate(${cx} ${cy})`}>
            <circle r="10" stroke={step <= fraction ? 'white' : 'var(--text-secondary)'} strokeWidth="1.5"
              fill={step <= fraction ? 'var(--trail)' : 'var(--bg-surface-1-solid)'}/>
            {step <= fraction && <path d="M-4 0l3 3 6-7" fill="none" stroke="#063b38" strokeWidth="2"/>}
          </g>;
        })}
        {fraction < 1 && <circle cx={x} cy={y} r="7" className="vr-marker" stroke="white" strokeWidth="2" fill="#efb741"/>}
      </svg>
    </div>
    {project && !!project.stages.length && <div className="vr-stages" aria-label="مرحله‌ها">
      {project.stages.map(stage => {
        const progress = taskProgress(tasks.filter(t => t.projectId === project.id && t.planning?.stageId === stage.id));
        const complete = progress.total > 0 && progress.completed === progress.total;
        return <button type="button" key={stage.id} aria-pressed={stageFilter === stage.id}
          onClick={() => onStage(stageFilter === stage.id ? 'all' : stage.id)}>
          <span className={complete ? 'done' : ''}>{complete && <Check size={14}/>}</span>{stage.title}
        </button>;
      })}
    </div>}
    {next && <p>قدم بعدی · {next.title}</p>}
  </section>;
}

export function WeeklyChart({days}: {days: DailyAnalyticsPoint[]}) {
  const id = useId();
  const [metric, setMetric] = useState<'doneTasksCount' | 'dayFocusMins'>('doneTasksCount');
  const [picked, setPicked] = useState('');
  const current = days.find(day => day.key === picked) ?? days.find(day => day.isToday) ?? days[6];
  const unit = metric === 'doneTasksCount' ? 'کار' : 'دقیقه';
  const step = Math.max(1, Math.ceil(Math.max(...days.map(day => day[metric])) / 5));
  const points = days.map((day,i) => ({day, x:49+i*44, y:181-30*day[metric]/step}));
  const past = points.filter(({day}) => !day.isFuture);
  return <section className="vr-report" aria-label="پیشرفت هفتگی">
    <div className="vr-metrics">
      <button aria-pressed={metric==='doneTasksCount'} onClick={() => setMetric('doneTasksCount')}>کارهای تکمیل‌شده</button>
      <button aria-pressed={metric==='dayFocusMins'} onClick={() => setMetric('dayFocusMins')}>دقیقه تمرکز</button>
    </div>
    <svg viewBox="0 0 340 212" direction="ltr" role="group" aria-label="نمودار روزانه">
      <defs>
        {['#ff6558','#ffa022'].map((color,i) => <linearGradient key={color} id={id+i} x2="0" y2="1">
          <stop stopColor={color}/><stop offset="1" stopColor={color} stopOpacity=".16"/>
        </linearGradient>)}
      </defs>
      {[0,1,2,3,4,5].map(i => <g key={i}>
        <path d={`M27 ${181-30*i}H336`} stroke="var(--border-subtle)" strokeDasharray="3 3"/>
        <text x="21" y={185-30*i} textAnchor="end">{step*i}</text>
      </g>)}
      {past.map(({x,y,day}) => {
        const radius = Math.min(14, 181-y);
        if (!radius) return null;
        return <path key={day.key} fill={`url(#${id}${day === current ? 1 : 0})`}
          d={`M${x-14} 181 V${y+radius} q0 ${-radius} ${radius} ${-radius} h${28-2*radius} q${radius} 0 ${radius} ${radius} V181 Z`}/>;
      })}
      <polyline points={past.map(p => p.x+','+p.y).join(' ')} stroke="#f68631" strokeWidth="2" fill="none"/>
      {points.map(({day,x,y}) => <g key={day.key}>
        {!day.isFuture && <circle cx={x} cy={y} r={current===day?5:3.5} fill="white" stroke="#fa802d" strokeWidth="2"/>}
        <text x={x} y="204" textAnchor="middle" opacity={day.isFuture ? 0.45 : 1}>{['ی','د','س','چ','پ','ج','ش'][day.date.getDay()]}</text>
        {!day.isFuture && <rect x={x-21} y="10" width="42" height="201" fill="transparent" role="button"
          tabIndex={0} aria-label={day.weekdayFull+' '+day.dayNumber+'، '+day[metric]+' '+unit} aria-pressed={day===current}
          onClick={() => setPicked(day.key)} onKeyDown={event => {
            if (['Enter',' '].includes(event.key)) { event.preventDefault(); setPicked(day.key); }
          }}/>}
      </g>)}
    </svg>
    <div className="vr-day" aria-live="polite">
      <strong>{current.weekdayFull} {current.dayNumber} {current.monthName}</strong>
      <span>{current.doneTasksCount} کار</span><span>{current.dayFocusMins} دقیقه تمرکز</span>
    </div>
  </section>;
}
