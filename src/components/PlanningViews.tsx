import {JalaliDate} from './JalaliDate';
import React,{useEffect,useRef,useState} from 'react';
import {usePlanning} from '../app/PlanningContext';
import {createEntityId} from '../domain/models';
import {localDate,Metric,parseNumber,PlanningEvent} from '../domain/planning';
import {eventCountdown,metricSummary} from '../utils/planningEngine';
import {Field,PlanningShell,useClock} from './PlanningShared';
import {ReminderFields} from './ReminderFields';
import {eventNames, reminderId, reminderProblem, resolveReminder, type EventKind, type RepeatFrequency} from '../domain/reminders';
import type {useReminders} from '../app/useReminders';
import './planning.css';
export {Field,PlanningShell} from './PlanningShared';
export {ProjectsView} from './ProjectsView';
export {TaskPlanningFields} from './TaskPlanningFields';
export {CapacityView} from './CapacityView';
const uid=()=>createEntityId('plan');
const today=()=>localDate(new Date());
const formatDate=(s:string)=>new Date(s+'T12:00:00').toLocaleDateString('fa-IR-u-nu-latn');
const blankEvent=():PlanningEvent=>({id:uid(),title:'',date:today(),time:''});
const repeatLabels: Record<RepeatFrequency,string> = {daily:'هر روز',weekly:'هر هفته',monthly:'هر ماه'};
export function EventsView({openId,onOpenHandled,reminders,addRef}: {
  addRef?:React.Ref<()=>void>; openId?:string; onOpenHandled:()=>void; reminders:ReturnType<typeof useReminders>;
}) {
  const {state,change,ready} = usePlanning();
  const [draft,setDraft] = useState(blankEvent);
  const [remove,setRemove] = useState('');
  const [error,setError] = useState('');
  const form = useRef<HTMLFormElement>(null);
  React.useImperativeHandle(addRef,()=>()=>{if(!draft.title.trim()){setDraft(blankEvent());setError('');}form.current?.scrollIntoView({block:'start'});form.current?.querySelector('input')?.focus();});
  const now = useClock();
  const update = (patch:Partial<PlanningEvent>) => {setDraft(current=>({...current,...patch}));setError('');};
  const edit = (event:PlanningEvent) => {
    setDraft({...event});setError('');
    form.current?.scrollIntoView({block:'start'});form.current?.focus({preventScroll:true});
  };
  useEffect(()=>{
    if (!ready || !openId) return;
    const event=state.events.find(e=>e.id===openId);
    if(event) edit(event);
    onOpenHandled();
  },[ready,openId,state.events,onOpenHandled]);
  const save = async (e:React.FormEvent) => {
    e.preventDefault();
    const existing=state.events.find(event=>event.id===draft.id);
    const inputs = (event?:PlanningEvent) => event && [event.date,event.time,event.repeat,event.reminder];
    const problem=JSON.stringify(inputs(existing))!==JSON.stringify(inputs(draft))
      && reminderProblem(draft.reminder,draft,Date.now());
    if (problem) {setError(problem);return;}
    if (await change(s=>{
      const entry={...draft,title:draft.title.trim()};
      const index=s.events.findIndex(event=>event.id===entry.id);
      if (index===-1) s.events.push(entry);else s.events[index]=entry;
    })) {setDraft(blankEvent());setError('');}
  };
  return <PlanningShell title="رویدادها و امتحان‌ها">

    <form ref={form} tabIndex={-1} className="kp-card" onSubmit={save}>
      <div className="kp-grid">
        <Field label="عنوان رویداد"><input required value={draft.title} onChange={e=>update({title:e.target.value})}/></Field>
        <Field label="نوع رویداد"><select value={draft.kind??'event'} onChange={e=>update({kind:e.target.value as EventKind})}>
          {Object.entries(eventNames).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field>
        <Field label="تاریخ"><JalaliDate required value={draft.date} onChange={day=>update({date:day})}/></Field>
        <Field label="ساعت اختیاری"><input type="time" value={draft.time??''} onChange={e=>update({time:e.target.value})}/></Field>
        <Field label="پروژهٔ مرتبط"><select value={draft.projectId??''} onChange={e=>update({projectId:e.target.value||undefined})}>
          <option value="">بدون پروژه</option>{state.projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></Field>
        <Field label="تکرار"><select value={draft.repeat??''} onChange={e=>{
          const repeat=(e.target.value||undefined) as RepeatFrequency|undefined;
          const rule=draft.reminder;
          update({repeat,reminder:repeat && rule?.mode==='custom'?{mode:'day',days:0,time:rule.time}:rule});
        }}><option value="">یک‌بار</option>{Object.entries(repeatLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field>
      </div>
      <ReminderFields value={draft.reminder} timing={draft} onChange={reminder=>update({reminder})}
        notice={reminders.notice(reminderId('event',draft.id))} canRequest={reminders.status(reminderId('event',draft.id))==='permission'}
        request={()=>void reminders.request()}/>
      {error && <p role="alert">{error}</p>}
      <div className="kp-actions"><button>ذخیرهٔ رویداد</button><button type="button" onClick={()=>{setDraft(blankEvent());setError('');}}>فرم جدید</button></div>
    </form>
    {!!state.deletedEvents?.length && <details className="vr-fold"><summary>رویدادهای حذف‌شده</summary>{state.deletedEvents.map(event=><div key={event.id} className="vr-between"><span>{event.title}</span><button onClick={()=>void change(s=>{
      s.events.push(event);s.deletedEvents=s.deletedEvents?.filter(item=>item.id!==event.id);
    })}>بازگرداندن</button></div>)}</details>}
    {!state.events.length && <p>اولین امتحان یا قرار خودت را ثبت کن.</p>}
    {[...state.events].sort((a,b)=>(a.date+(a.time??'')).localeCompare(b.date+(b.time??''))).map(event=>{
      const next=event.repeat && resolveReminder({mode:'before',minutes:0},{...event,time:event.time||'23:59'},+now);
      const occurrence=next ? {...event,date:localDate(new Date(next))} : event;
      return <article className="kp-card" key={event.id}><h3>{event.title}</h3>
        <p>{eventNames[event.kind??'event']} · {event.repeat && repeatLabels[event.repeat]+' · '}{formatDate(occurrence.date)} {event.time} — <strong>{eventCountdown(occurrence,now)}</strong></p>
        {event.reminder && <p>{reminders.notice(reminderId('event',event.id)) || 'تنظیم یادآوری ذخیره شده است.'}</p>}
        <div className="kp-actions"><button onClick={()=>edit(event)}>ویرایش</button>
          <button onClick={()=>setRemove(event.id)}>حذف</button>{remove===event.id && <><span>این رویداد حذف شود؟</span><button onClick={async()=>{
            if (await change(s=>{(s.deletedEvents ??= []).push(event);s.events=s.events.filter(x=>x.id!==event.id);})) {
              setRemove('');if(draft.id===event.id) setDraft(blankEvent());
            }
          }}>تأیید حذف رویداد</button><button onClick={()=>setRemove('')}>انصراف</button></>}</div>
      </article>;
    })}
  </PlanningShell>;
}
const newMetric = (): Metric => ({
  id: uid(),
  title: '',
  unit: '',
  description: '',
  aggregate: 'sum',
  direction: 'neutral',
  entries: []
});
export function TrackingView() {
  const {
    state,
    change
  } = usePlanning();
  const [draft, setDraft] = useState(newMetric);
  const [selected, setSelected] = useState('');
  const [value, setValue] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [entryId, setEntryId] = useState('');
  const [error, setError] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [remove, setRemove] = useState('');
  const [editorOpen, setEditorOpen] = useState(!state.metrics.length);
  const metric = state.metrics.find(m => m.id === selected);
  const rows = metric?.entries.filter(e => (!from || e.date >= from) && (!to || e.date <= to)).sort((a, b) => a.date.localeCompare(b.date)) ?? [];
  const old = state.metrics.find(m => m.id === draft.id);
  const count = old?.entries.length ?? 0;
  const record = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseNumber(value);
    if (n === null || !metric) {
      setError('یک عدد معتبر وارد کن.');
      return;
    }
    if (metric.min !== undefined && n < metric.min || metric.max !== undefined && n > metric.max) {
      setError('مقدار خارج از حدود تعریف‌شده است؛ مقدار یا حدود شاخص را اصلاح کن.');
      return;
    }
    if (await change(s => {
      const m = s.metrics.find(m => m.id === selected)!;
      m.entries = m.entries.filter(x => x.id !== entryId);
      m.entries.push({
        id: entryId || uid(),
        date,
        value: n,
        note
      });
    })) {
      setEntryId('');
      setValue('');
      setNote('');
      setError('');
    }
  };
  const min = rows.length ? Math.min(...rows.map(x => x.value)) : 0,
    max = rows.length ? Math.max(...rows.map(x => x.value)) : 1;
  const stamps = rows.map(x => new Date(x.date + 'T12:00:00').getTime());
  const start = stamps[0] ?? 0,
    end = stamps.at(-1) ?? 1;
  return <PlanningShell title="پیگیری‌ها"><p>شاخص دلخواه بساز و فقط داده‌های واقعی خودت را ثبت کن.</p><details className="kp-card" open={editorOpen} onToggle={e => setEditorOpen(e.currentTarget.open)}><summary>ساخت یا ویرایش شاخص</summary><form onSubmit={async e => {
        e.preventDefault();
        if (await change(s => {
          const existing = s.metrics.find(x => x.id === draft.id);
          if (existing?.entries.length && existing.unit !== draft.unit) throw Error('برای واحد جدید، شاخص جدید بساز؛ اعداد قبلی خودکار تبدیل نمی‌شوند.');
          s.metrics = s.metrics.filter(x => x.id !== draft.id);
          s.metrics.push({
            ...draft,
            entries: existing?.entries ?? [],
            title: draft.title.trim()
          });
        })) {
          setSelected(draft.id);
          setDraft(newMetric());
          setEditorOpen(false);
        }
      }}><div className="kp-grid"><Field label="نام شاخص"><input required value={draft.title} onChange={e => setDraft({
              ...draft,
              title: e.target.value
            })} /></Field><Field label="واحد"><input required disabled={count > 0} value={draft.unit} onChange={e => setDraft({
              ...draft,
              unit: e.target.value
            })} /></Field><Field label="توضیح"><input value={draft.description} onChange={e => setDraft({
              ...draft,
              description: e.target.value
            })} /></Field><Field label="خلاصه‌سازی"><select value={draft.aggregate} onChange={e => setDraft({
              ...draft,
              aggregate: e.target.value as Metric['aggregate']
            })}><option value="sum">جمع</option><option value="mean">میانگین</option><option value="last">آخرین مقدار</option></select></Field><Field label="جهت مطلوب"><select value={draft.direction} onChange={e => setDraft({
              ...draft,
              direction: e.target.value as Metric['direction']
            })}><option value="neutral">بدون جهت مطلوب</option><option value="up">افزایش</option><option value="down">کاهش</option></select></Field><Field label="پروژه"><select value={draft.projectId ?? ''} onChange={e => setDraft({
              ...draft,
              projectId: e.target.value || undefined
            })}><option value="">بدون پروژه</option>{state.projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></Field>{(['min', 'max'] as const).map(k => <Field key={k} label={k === 'min' ? 'حداقل اختیاری' : 'حداکثر اختیاری'}><input type="number" step="any" value={draft[k] ?? ''} onChange={e => setDraft({
              ...draft,
              [k]: e.target.value === '' ? undefined : Number(e.target.value)
            })} /></Field>)}</div>{count > 0 && <p>برای تغییر واحد، شاخص تازه بساز؛ واحد اندازه‌گیری قبلی حفظ می‌شود.</p>}<div className="kp-actions"><button>ذخیرهٔ شاخص</button><button type="button" onClick={() => setDraft(newMetric())}>فرم جدید</button></div></form></details>
    <Field label="شاخص"><select value={selected} onChange={e => {
        setSelected(e.target.value);
        setEntryId('');
        setValue('');
        setNote('');
      }}><option value="">انتخاب شاخص</option>{state.metrics.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></Field>
    {metric && <><button onClick={() => {
        setDraft(structuredClone(metric));
        setEditorOpen(true);
      }}>ویرایش مشخصات شاخص</button><form className="kp-card" onSubmit={record}><div className="kp-grid"><Field label={`مقدار (${metric.unit})`}><input required inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} /></Field><Field label="تاریخ"><JalaliDate required value={date} onChange={day=>setDate(day)}/></Field><Field label="یادداشت اختیاری"><input value={note} onChange={e => setNote(e.target.value)} /></Field></div><button>{entryId ? 'ذخیرهٔ ویرایش' : 'ثبت مقدار'}</button>{error && <p role="alert">{error}</p>}</form><div className="kp-grid"><Field label="از تاریخ"><JalaliDate value={from} onChange={day=>setFrom(day)}/></Field><Field label="تا تاریخ"><JalaliDate value={to} onChange={day=>setTo(day)}/></Field></div><p>{metric.aggregate === 'sum' ? 'جمع' : metric.aggregate === 'mean' ? 'میانگین' : 'آخرین مقدار'}: {metricSummary(metric, from, to || '9999-12-31')?.toLocaleString('fa-IR-u-nu-latn') ?? 'داده‌ای ثبت نشده'} {metric.unit}</p>
      {rows.length > 0 && <figure className="kp-card"><svg viewBox="0 0 600 200" role="img" aria-label={`نمودار مقادیر ${metric.title}؛ جزئیات در جدول زیر`}><line x1="35" y1="165" x2="580" y2="165" stroke="currentColor" opacity=".4" />{rows.map((r, i) => <circle key={r.id} cx={end === start ? 300 : 35 + (stamps[i] - start) / (end - start) * 545} cy={max === min ? 90 : 155 - (r.value - min) / (max - min) * 125} r="5" fill="var(--accent-primary, #6366f1)"><title>{formatDate(r.date)}: {r.value} {metric.unit}</title></circle>)}</svg><figcaption>هر نقطه یک ثبت است؛ فاصلهٔ افقی متناسب با تاریخ است. روز بدون داده صفر حساب نمی‌شود.</figcaption></figure>}
      <div className="kp-table"><table><thead><tr><th>تاریخ</th><th>مقدار</th><th>یادداشت</th><th>عملیات</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td>{formatDate(r.date)}</td><td>{r.value} {metric.unit}</td><td>{r.note}</td><td><button onClick={() => {
                  setEntryId(r.id);
                  setValue(String(r.value));
                  setDate(r.date);
                  setNote(r.note);
                }}>ویرایش ثبت</button><button onClick={() => setRemove(r.id)}>حذف ثبت</button>{remove === r.id && <><button onClick={async () => {
                    if (await change(s => {
                      const m = s.metrics.find(m => m.id === selected)!;
                      m.entries = m.entries.filter(x => x.id !== r.id);
                    })) {
                      setRemove('');
                      setEntryId('');
                      setValue('');
                    }
                  }}>تأیید حذف ثبت</button><button onClick={() => setRemove('')}>انصراف</button></>}</td></tr>)}</tbody></table></div></>}
  </PlanningShell>;
}
