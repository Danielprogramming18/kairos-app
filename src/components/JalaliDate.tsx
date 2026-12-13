import {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X} from 'lucide-react';
import {getFullPersianYearCalendar, getPersianParts, getTodayKey, parseDateKey} from '../utils/persianDate';

type Props = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  label?: string;
  required?: boolean;
};

// Only the display calendar changes. The stored key remains the same local day.
export function JalaliDate({value, id, label, onChange, required}: Props) {
  const [open, setOpen] = useState(false);
  const {jDay, monthName, jYear} = getPersianParts(parseDateKey(value));
  return <>
    <button id={id} type="button" className="vr-date" aria-haspopup="dialog"
      aria-label={label} onClick={() => setOpen(true)}>
      <CalendarDays size={17}/>{value ? jDay+' '+monthName+' '+jYear : 'انتخاب تاریخ'}
    </button>
    {open && createPortal(<MonthPicker value={value} required={required}
      close={() => setOpen(false)} onChange={onChange}/>, document.body)}
  </>;
}

function MonthPicker({value, onChange, required, close}: Props & {close: () => void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const start = getPersianParts(parseDateKey(value));
  const [cursor, setCursor] = useState(start.jYear*12 + start.jMonth-1);
  const year = Math.floor(cursor/12);
  const month = useMemo(() => getFullPersianYearCalendar(year), [year])[cursor%12];
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('[aria-pressed=true], [aria-current=date]')?.focus();
    return () => el.close();
  }, []);
  const pick = (key: string) => { onChange(key); close(); };
  return <dialog ref={ref} dir="rtl" className="vr-picker vr-mini" aria-label="انتخاب تاریخ شمسی"
    onCancel={close} onClick={e=>{e.stopPropagation(); if(e.target===e.currentTarget) close();}}>
    <div>
      <header>
        <button type="button" aria-label="سال قبل" onClick={()=>setCursor(cursor-12)}><ChevronsRight/></button>
        <button type="button" aria-label="ماه قبل" onClick={()=>setCursor(cursor-1)}><ChevronRight/></button>
        <strong aria-live="polite">{month.monthName} {year}</strong>
        <button type="button" aria-label="ماه بعد" onClick={()=>setCursor(cursor+1)}><ChevronLeft/></button>
        <button type="button" aria-label="سال بعد" onClick={()=>setCursor(cursor+12)}><ChevronsLeft/></button>
      </header>
      <div className="vr-days">
        {'شیدسچپج'.split('').map(d=><span key={d}>{d}</span>)}
        {month.days.map(day=><button type="button" key={day.key}
          style={day.jDay===1 ? {gridColumnStart:month.startWeekdayOffset+1} : undefined}
          aria-label={day.jDay+' '+month.monthName+' '+year}
          aria-pressed={value===day.key} aria-current={day.isToday?'date':undefined}
          onClick={()=>pick(day.key)}>{day.jDay}</button>)}
      </div>
      <footer>
        <button type="button" onClick={()=>pick(getTodayKey())}>امروز</button>
        {!required && value && <button type="button" onClick={()=>pick('')}>حذف تاریخ</button>}
        <button type="button" onClick={close} aria-label="بستن تقویم"><X size={18}/></button>
      </footer>
    </div>
  </dialog>;
}
