import {usePlanning} from '../app/PlanningContext';
import {JalaliDate} from './JalaliDate';
import {quadrants} from './PriorityMatrix';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CheckSquare, Sparkles, X } from 'lucide-react';
import type { FocusSession, Task } from '../types';
import { TaskPlanningFields } from './PlanningViews';
import { getTodayKey } from '../utils/persianDate';
import { parseNaturalTaskInput } from '../utils/nlpTaskParser';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';
import { restoreTaskEditorDraft, taskEditorDraft, validateTaskEditor, type TaskEditorDraft, type TaskEditorSave } from '../utils/taskEditor';
import {taskReminderTiming} from '../domain/reminders';
import {delayReminder} from '../utils/repeatingTasks';
import {ReminderFields} from './ReminderFields';
import './taskEditor.css';

interface TaskModalProps {
  isOpen: boolean; taskToEdit: Task | null; defaultDateKey?: string; defaultProjectId?: string; defaultListId?:string; defaultQuadrant?: number; sessions?: FocusSession[];
  reminderNotice?:string; canRequestReminder?:boolean; requestReminder?:()=>void;
  onClose: () => void; onSave: (taskData: TaskEditorSave) => Promise<boolean> | boolean | void;
}
const DRAFT_KEY = 'kairos_unsaved_task_draft_v1';

export const TaskModal: React.FC<TaskModalProps> = ({ isOpen, taskToEdit, defaultDateKey, defaultProjectId = '', defaultListId = '', defaultQuadrant, onClose, onSave, reminderNotice, canRequestReminder, requestReminder }) => {
  const {state:planningState}=usePlanning();
  const lists=planningState.taskLists??[];
  const oldDraftKey = defaultQuadrant ? DRAFT_KEY + ':q' + defaultQuadrant : defaultProjectId ? DRAFT_KEY + ':' + defaultProjectId : defaultListId ? DRAFT_KEY + ':list:' + defaultListId : defaultDateKey === '' ? DRAFT_KEY+':inbox' : DRAFT_KEY;
  const today = getTodayKey();
  const draftKey = oldDraftKey + ':from:' + (defaultDateKey ?? today);
  const [draft, setDraft] = useState<TaskEditorDraft>(() => taskEditorDraft(null, defaultDateKey ?? today));
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [byMatrix, setByMatrix] = useState(false);
  const [expanded, setExpanded] = useState({ project: false, advanced: false });
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  const baseline = useRef('');
  const closeEditor = () => { setExpanded({ project: false, advanced: false }); onClose(); };
  const field = <K extends keyof TaskEditorDraft>(key: K, value: TaskEditorDraft[K]) => setDraft(current => ({ ...current, [key]: value }));

  // Initialize the correct draft before paint, not after a stale or empty title appears.
  useLayoutEffect(() => {
    if (!isOpen) { setLoaded(false); setExpanded({ project: false, advanced: false }); return; }
    let next = taskEditorDraft(taskToEdit, defaultDateKey ?? getTodayKey());
    if (!taskToEdit) {
      next.projectId = defaultProjectId;
      next.planning.listId = defaultListId || undefined;
      try { const scoped = localStorage.getItem(draftKey);
        const saved = scoped || localStorage.getItem(oldDraftKey);
        if (saved) {
          const raw = JSON.parse(saved);
          next = restoreTaskEditorDraft(raw, scoped && typeof raw.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.targetDate) ? raw.targetDate : defaultDateKey ?? getTodayKey()) || next;
          if (!scoped) {
            localStorage.setItem(draftKey, JSON.stringify(next));
            localStorage.removeItem(oldDraftKey);
          }
        } } catch { /* Keep the usable empty form. */ }
    }
    if (!taskToEdit && defaultProjectId && next.projectId!==defaultProjectId) {
      next.projectId=defaultProjectId;
      next.planning.stageId=undefined;
    }
    if (!taskToEdit && defaultListId) next.planning.listId=defaultListId;
    if (!taskToEdit && defaultQuadrant) {
      next.planning.quadrant = defaultQuadrant;
      next.priority = String(defaultQuadrant);
    }
    setDraft(next); baseline.current = JSON.stringify(next); setLoaded(true); setSaving(false); setErrors({});
    setByMatrix(!!next.planning.quadrant);
    setExpanded({ project: false, advanced: false });
  }, [isOpen, taskToEdit?.id, defaultDateKey, defaultProjectId, defaultListId, defaultQuadrant, draftKey]);

  useEffect(() => {
    if (!isOpen) return;
    const visual = window.visualViewport;
    const update = () => setViewport(visual ? { height: visual.height, top: visual.offsetTop } : null);
    update(); visual?.addEventListener('resize', update); visual?.addEventListener('scroll', update);
    return () => { visual?.removeEventListener('resize', update); visual?.removeEventListener('scroll', update); };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !loaded) return;
    const dirty = JSON.stringify(draft) !== baseline.current;
    if (!taskToEdit) {
      try { if (dirty || draft.title || draft.description) localStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* Saving the task still remains available. */ }
    }
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isOpen, loaded, draft, taskToEdit, draftKey]);

  const nlp = useMemo(() => draft.title.trim() ? parseNaturalTaskInput(draft.title) : null, [draft.title]);
  const applyNlp = () => {
    if (!nlp) return;
    setDraft(current => ({ ...current, title: nlp.title, ...(nlp.extractedDateDetected ? { targetDate: nlp.targetDate, noDate:false } : {}), ...(nlp.extractedPriorityDetected ? { priority: String(nlp.priority), planning:{...current.planning,quadrant:undefined} } : {}), ...(nlp.extractedReminderDetected && nlp.reminderTime ? { reminderTime: nlp.reminderTime, planning:{...current.planning, ...(nlp.extractedPriorityDetected ? {quadrant:undefined} : {}),reminder:undefined,snooze:undefined} } : {}) }));
    if (nlp.extractedPriorityDetected) setByMatrix(false);
  };
  const modalRef = useModalFocusTrap<HTMLDivElement>(isOpen, () => { if (!saving) closeEditor(); }, '#task-modal-title-input');
  const errorText = (name: string) => errors[name] && <p id={`task-error-${name}`} className="kte-error" role="alert">{errors[name]}</p>;
  const setQuadrant = (quadrant?: number) => {
    setByMatrix(!!quadrant);
    setDraft(current => ({...current, priority: quadrant ? String(quadrant) : current.priority,
      planning: {...current.planning, quadrant}}));
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (saving || !loaded) return;
    const result = validateTaskEditor(draft, getTodayKey(), taskToEdit);
    setErrors(result.errors);
    if (!result.data) {
      if (result.errors.duration || result.errors.due || result.errors.planning) setExpanded(current => ({ ...current, advanced: true }));
      if (result.errors.reminder) setExpanded(current => ({ ...current, advanced: true }));
      if (result.errors.priority) setByMatrix(false);
      if (result.errors.title) document.getElementById('task-modal-title-input')?.focus();
      return;
    }
    setSaving(true);
    try {
      const saved = await onSave(result.data);
      if (saved === false) { setErrors({ save: 'ذخیره انجام نشد؛ پیام خطا را بررسی کن و دوباره تلاش کن.' }); return; }
      if (!taskToEdit) { try { localStorage.removeItem(draftKey); } catch { /* The canonical task has already saved. */ } }
      closeEditor();
    } catch (error) { setErrors({ save: (error as Error).message || 'ذخیره انجام نشد.' }); }
    finally { setSaving(false); }
  };

  if (!isOpen) return null;
  return <div className="kte-backdrop kairos-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="task-modal-title" style={viewport ? { height: viewport.height, top: viewport.top, bottom: 'auto' } : undefined} onClick={event => { if (event.target === event.currentTarget && !saving) closeEditor(); }}>
    <div ref={modalRef} tabIndex={-1} className="kte-panel kairos-modal-panel" style={viewport ? { maxHeight: Math.max(180, viewport.height - 24) } : undefined}>
      <header className="kte-header"><h3 id="task-modal-title"><CheckSquare className="w-5 h-5 text-indigo-500" />{taskToEdit ? 'ویرایش کار' : 'ثبت کار جدید'}</h3><button type="button" onClick={closeEditor} disabled={saving} aria-label="بستن پنجره"><X className="w-5 h-5" /></button></header>
      <form id="task-editor-form" noValidate onSubmit={submit} className="kte-scroll">
        <fieldset disabled={saving || !loaded}>
          <label className="kte-field" htmlFor="task-modal-title-input"><span>عنوان کار *</span><input id="task-modal-title-input" type="text" required value={draft.title} onChange={event => field('title', event.target.value)} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'task-error-title' : undefined} placeholder="چه کاری می‌خواهی انجام بدهی؟" /></label>{errorText('title')}
          {nlp?.hasExtractedTokens && (nlp.extractedDateDetected || nlp.extractedPriorityDetected || nlp.extractedReminderDetected) && <div className="kte-nlp" data-testid="nlp-extraction-preview"><p><Sparkles className="w-4 h-4" /> از متن، {nlp.extractedDateDetected ? 'تاریخ، ' : ''}{nlp.extractedPriorityDetected ? 'اولویت، ' : ''}{nlp.extractedReminderDetected ? 'یادآور، ' : ''}پیشنهاد شده است؛ پیش از ثبت بررسی کن.</p><button type="button" onClick={applyNlp}>اعمال مقادیر استخراج‌شده</button></div>}
          <div className="kte-field"><label htmlFor="task-editor-date">تاریخ انجام</label>
            <JalaliDate id="task-editor-date" value={draft.noDate ? '' : draft.targetDate || today} onChange={date=>setDraft(d=>({...d,targetDate:date,noDate:!date}))}/><button type="button" className="vr-more" onClick={()=>setDraft(d=>({...d,noDate:!d.noDate,targetDate:d.noDate?today:d.targetDate}))}>{draft.noDate?'تعیین تاریخ':'بدون تاریخ'}</button>
            {draft.noDate&&<small>این کار در تقویم و کارهای عقب‌افتاده نمایش داده نمی‌شود.</small>}
          </div>{errorText('date')}
          <div className="vr-priority">
            <div className="valorost-work-tabs">
              <button type="button" aria-pressed={!byMatrix} onClick={()=>setQuadrant()}>اولویت عددی</button>
              <button type="button" aria-pressed={byMatrix} onClick={()=>setQuadrant(draft.planning.quadrant ?? 1)}>ماتریس</button>
            </div>
            {byMatrix ? <select aria-label="اهمیت و فوریت" value={draft.planning.quadrant} onChange={e=>setQuadrant(Number(e.target.value))}>
              {quadrants.map(({title},i)=><option key={i} value={i+1}>{title}</option>)}
            </select> : <select id="task-editor-priority" aria-label="شمارهٔ اولویت" value={draft.priority} onChange={e=>field('priority',e.target.value)}>
              {Array.from({length:20},(_,i)=><option key={i} value={i+1}>اولویت {i+1}</option>)}
            </select>}
          </div>{errorText('priority')}
          {!draft.noDate&&<><ReminderFields task foregroundTime={draft.reminderTime} onForegroundChange={time=>setDraft(current=>({...current,reminderTime:time,planning:{...current.planning,reminder:undefined,snooze:undefined}}))} value={draft.planning.reminder} timing={taskReminderTiming(draft.targetDate,draft.dueAt)}
            onChange={reminder=>{if(reminder?.mode==='before')setExpanded(current=>({...current,advanced:true}));setDraft(current=>({...current,planning:{...current.planning,reminder,snooze:undefined},
              reminderTime:''}));}}
            notice={reminderNotice} canRequest={canRequestReminder} request={requestReminder}/>
          {errorText('nativeReminder')}{errorText('reminder')}
          {taskToEdit && !taskToEdit.completed && (draft.planning.reminder||draft.reminderTime||draft.planning.snooze) && <div className="vr-snooze-editor"><button type="button" onClick={()=>field('planning',{...draft.planning,snooze:delayReminder(Date.now(),10)})}>یادآوری 10 دقیقه بعد</button>{draft.planning.snooze&&<button type="button" onClick={()=>field('planning',{...draft.planning,snooze:undefined})}>لغو تعویق</button>}{draft.planning.snooze&&<small>بعد از ذخیره، زمان جدید یادآوری اعمال می‌شود.</small>}</div>}
          {!draft.noDate && !draft.projectId && !taskToEdit?.completed && <label className="kte-field">تکرار کار<select aria-label="تکرار کار" value={draft.planning.repeat??''} onChange={event=>field('planning',{...draft.planning,repeat:(event.target.value||undefined) as typeof draft.planning.repeat})}><option value="">بدون تکرار</option><option value="daily">روزانه</option><option value="weekly">هفتگی</option><option value="monthly">ماهانه شمسی</option></select>{draft.planning.repeat&&<small>پس از انجام، نوبت بعدی ساخته می‌شود؛ نوبت‌های از دست رفته ایجاد نمی‌شوند.</small>}</label>}

          </>}
          {!draft.projectId&&<label className="kte-field">فهرست شخصی<select aria-label="فهرست شخصی" value={lists.some(l=>l.id===draft.planning.listId)?draft.planning.listId:''} onChange={e=>field('planning',{...draft.planning,listId:e.target.value||undefined})}><option value="">صندوق ورودی</option>{lists.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label>}
          <details open={expanded.project} onToggle={event => { const open = event.currentTarget.open; setExpanded(current => ({ ...current, project: open })); }}><summary>پروژه و مرحله{draft.projectId ? ' · انتخاب شده' : ''}</summary><TaskPlanningFields projectId={draft.projectId} planning={draft.planning}
              onProject={id=>field('projectId',id)} onChange={p=>field('planning',p)} /></details>
          <details open={expanded.advanced} onToggle={event => { const open = event.currentTarget.open; setExpanded(current => ({ ...current, advanced: open })); }}><summary>توضیحات بیشتر</summary><label className="kte-field" htmlFor="task-editor-description"><span>توضیحات و جزئیات (اختیاری)</span><textarea id="task-editor-description" rows={3} value={draft.description} onChange={event => field('description', event.target.value)} /></label><label className="kte-field">از اینجا ادامه بده<textarea rows={2} value={draft.planning.resume??''} onChange={e=>field('planning',{...draft.planning,resume:e.target.value})}/></label>
            {!draft.noDate && (draft.dueAt || draft.planning.reminder?.mode==='before') && <div className="kte-field">
              <span>موعد یادآوری</span>
              <JalaliDate value={draft.dueAt.slice(0,10)} onChange={day=>setDraft(d=>({...d,dueEdited:true,dueAt:day?day+'T'+(d.dueAt.slice(11)||'12:00'):''}))}/>
              {draft.dueAt && <input type="time" aria-label="ساعت موعد" value={draft.dueAt.slice(11)} onChange={e=>{const time=e.target.value;setDraft(d=>({...d,dueEdited:true,dueAt:d.dueAt.slice(0,11)+time}));}}/>}
            </div>}
            {errorText('due')}{errorText('planning')}{errorText('duration')}</details>
        </fieldset>
      </form>
      <footer className="kte-footer">{errorText('save')}<div><button type="button" disabled={saving} onClick={closeEditor}>انصراف</button><button className="kte-save" type="submit" form="task-editor-form" disabled={saving || !loaded}>{saving ? 'در حال ذخیره…' : 'ذخیرهٔ کار'}</button></div></footer>
    </div>
  </div>;
};
