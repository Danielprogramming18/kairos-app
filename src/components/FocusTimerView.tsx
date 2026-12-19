import type {useFocusMusic} from '../app/useFocusMusic';
import React, { useState } from 'react';
import { Play, Pause, RotateCcw, SkipForward, Check, AlertTriangle, Plus, X, Music2, Volume2, VolumeX } from 'lucide-react';
import { Task } from '../types';
import { displayNumber } from '../utils/persianDate';
import { formatTimerClockLatin } from '../utils/pomodoroEngine';
import { GlobalPomodoroController } from '../app/useGlobalPomodoro';

interface FocusTimerViewProps {
  music: ReturnType<typeof useFocusMusic>;
  tasks: Task[];
  controller: GlobalPomodoroController;
}
export function FocusTimerView({tasks,music,controller}:FocusTimerViewProps) {
  const {timerState,timeLeft,elapsedMinutes,elapsedSeconds,pendingConfirmation,handleTogglePlay,handleReset,handleSkip,handlePresetChange,handleSelectTask,handleFinishEarlyAndLog,confirmPendingAndLogPrevious,confirmPendingAndDiscardPrevious,cancelPendingConfirmation}=controller;
  const [customMinutesInput,setCustomMinutesInput]=useState(String(timerState.selectedPresetMinutes));
  const [showCustomInput,setShowCustomInput]=useState(false);
  const [customMode,setCustomMode]=useState(timerState.selectedPresetMinutes!==25);
  React.useEffect(()=>{setCustomMode(timerState.selectedPresetMinutes!==25);},[timerState.selectedPresetMinutes]);
  const [expandedTrack,setExpandedTrack]=useState<string|null>(null);
  const progress=Math.max(0,Math.min(1,1-timeLeft/Math.max(1,timerState.durationSeconds)));
  const activeTask=tasks.find(t=>t.id===timerState.taskId);
  const formattedTime=formatTimerClockLatin(timeLeft);
  const muteLabel=music.muted?'وصل صدای موسیقی':'قطع صدای موسیقی';
  const clock=(sec:number)=>formatTimerClockLatin(Math.round(sec));
  return <section className="vr-focus vr-focus-clean">
    <div className="vr-text-tabs" aria-label="نوع تمرکز">
      <button type="button" aria-pressed={!customMode} onClick={()=>{setShowCustomInput(false);if(timerState.selectedPresetMinutes!==25)handlePresetChange(25);setCustomMode(false);}}>پومودورو</button>
      <button type="button" data-testid="timer-custom-duration-toggle" aria-pressed={customMode} onClick={()=>{setCustomMinutesInput(String(timerState.selectedPresetMinutes));setShowCustomInput(v=>!v);setCustomMode(true);}}>زمان دلخواه</button>
    </div>
    {showCustomInput&&<form className="vr-duration-form" onSubmit={e=>{e.preventDefault();const n=Number(customMinutesInput);if(!Number.isInteger(n)||n<1||n>240)return;if(n!==timerState.selectedPresetMinutes)handlePresetChange(n);setShowCustomInput(false);}}>
      <label htmlFor="custom-focus-minutes">مدت تمرکز</label><input id="custom-focus-minutes" type="number" min={1} max={240} required value={customMinutesInput} onChange={e=>setCustomMinutesInput(e.target.value)}/><span>دقیقه</span><button type="submit">اعمال</button>
    </form>}
    <div className="vr-focus-phase">{timerState.phase==='work'?'تمرکز':timerState.phase==='long_break'?'استراحت طولانی':'استراحت کوتاه'} <span>· {displayNumber(Math.round(timerState.durationSeconds/60))} دقیقه</span></div>
    <div className="valorost-timer-ring vr-tick-timer">
      <svg viewBox="0 0 300 300" aria-hidden="true">
        {Array.from({length:60},(_,i)=><line key={i} x1={150} y1={i%5===0?10:14} x2={150} y2={26} transform={`rotate(${i*6} 150 150)`} className={i<Math.floor(progress*60)?'vr-tick-done':'vr-tick'}/>)}
      </svg>
      <div className="vr-clock" dir="ltr" data-testid="focus-timer-clock">{formattedTime}</div>
      {activeTask&&<p title={activeTask.title}>{activeTask.title}</p>}
    </div>
    <div className="vr-focus-actions">
      <button type="button" className="vr-plain-icon" aria-label="بازنشانی تایمر" onClick={()=>handleReset()}><RotateCcw size={23}/></button>
      <button type="button" className="vr-focus-start" data-testid="focus-timer-play-pause" onClick={handleTogglePlay}>{timerState.isRunning?<><Pause size={20}/>توقف موقت</>:<><Play size={20} fill="currentColor"/>{elapsedSeconds>0?'ادامهٔ جلسه':'شروع تمرکز'}</>}</button>
      <button type="button" className="vr-plain-icon" aria-label="عبور از این مرحله" onClick={handleSkip}><SkipForward size={23}/></button>
    </div>
    {timerState.phase==='work'&&elapsedMinutes>0&&<button type="button" className="vr-focus-finish" onClick={handleFinishEarlyAndLog}><Check size={18}/> ثبت زمان واقعی ({displayNumber(elapsedMinutes)} دقیقه)</button>}
            {pendingConfirmation && (
              <div
                role="alertdialog"
                aria-label="تأیید تغییر در جلسهٔ تمرکز فعال"
                data-testid="timer-active-session-confirmation"
                className="w-full p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-right space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-token-primary">
                      جلسهٔ تمرکز فعلی در جریان است (
                      {pendingConfirmation.elapsedMinutes > 0
                        ? `${displayNumber(pendingConfirmation.elapsedMinutes)} دقیقه`
                        : `${displayNumber(pendingConfirmation.elapsedSeconds)} ثانیه`}{' '}
                      سپری شده)
                    </div>
                    <p className="text-token-secondary leading-relaxed">
                      برای جلوگیری از ثبت زمان کار قبلی به نام کار جدید یا از دست رفتن زمان تمرکز، نحوهٔ ادامه را انتخاب کنید:
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="timer-confirm-cancel-btn"
                    onClick={()=>{cancelPendingConfirmation();setCustomMode(timerState.selectedPresetMinutes!==25);}}
                    className="px-3 py-1.5 rounded-lg bg-surface-1 border border-token-subtle text-token-primary text-xs font-semibold cursor-pointer"
                  >
                    ادامهٔ جلسهٔ فعلی
                  </button>
                  <button
                    type="button"
                    data-testid="timer-confirm-discard-btn"
                    onClick={confirmPendingAndDiscardPrevious}
                    className="px-3 py-1.5 rounded-lg bg-surface-2 text-token-secondary hover:text-token-primary text-xs font-semibold cursor-pointer"
                  >
                    صرف‌نظر از زمان سپری‌شده
                  </button>
                  <button
                    type="button"
                    data-testid="timer-confirm-log-btn"
                    onClick={confirmPendingAndLogPrevious}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    ثبت زمان قبلی و اعمال تغییر
                  </button>
                </div>
              </div>
            )}

    <label className="vr-focus-task"><span>کار این جلسه</span><select id="focus-task-select" aria-label="کار این جلسه" value={timerState.taskId||''} onChange={e=>handleSelectTask(e.target.value)}><option value="">تمرکز آزاد</option>{tasks.filter(t=>!t.completed&&!t.deletedAt&&t.status!=='archived'||t.id===timerState.taskId).map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
    <section className="vr-music-list" aria-label="موسیقی تمرکز">
      <div className="vr-between">
        <h2><Music2 size={19}/>موسیقی تمرکز</h2>
        <div className="flex items-center">
          <button type="button" className="vr-plain-icon" aria-label={muteLabel} title={muteLabel} onClick={music.toggleMute}>
            {music.muted?<VolumeX size={21} aria-hidden="true"/>:<Volume2 size={21} aria-hidden="true"/>}
          </button>
          <label className="vr-music-add" title="افزودن موسیقی"><Plus size={24}/><input disabled={!music.ready} type="file" multiple accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.opus" aria-label="افزودن موسیقی" onChange={e=>{music.add(e.target.files);e.target.value='';}}/></label>
        </div>
      </div>
      {music.tracks.map(track=><div key={track.id} className="vr-music-track">
        <div className="vr-between"><button className="vr-track-name" aria-pressed={music.selected===track.id} onClick={()=>{music.select(track.id);setExpandedTrack(v=>v===track.id?null:track.id);}}><Music2 size={16}/><span dir="auto">{track.name.replace(/\.[^.]+$/,'')}</span></button><button type="button" className="vr-plain-icon" aria-label={'حذف '+track.name} onClick={()=>music.remove(track.id)}><X size={19}/></button></div>
        {music.selected===track.id&&expandedTrack===track.id&&<div className="vr-track-seek" dir="ltr"><span>{clock(music.position)}</span><input aria-label="موقعیت پخش موسیقی" type="range" min={0} max={music.duration||1} value={music.position} disabled={!music.duration} onChange={e=>music.seek(Number(e.target.value))}/><span>{clock(music.duration)}</span></div>}
      </div>)}
      {!music.tracks.length&&<p className="vr-music-empty">بدون موسیقی</p>}
      {music.error&&<p role="alert">پخش یا افزودن فایل ممکن نشد. فایل صوتی معتبر (مجموعاً تا ۲۰۰ مگابایت) انتخاب کن.</p>}
      {music.storageError&&<p role="status">ذخیرهٔ محلی موسیقی ممکن نیست؛ فایل‌ها فقط در این جلسه می‌مانند.</p>}
    </section>
  </section>;
}
